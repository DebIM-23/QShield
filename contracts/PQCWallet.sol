// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./interfaces/IDilithiumVerifier.sol";
import "./NotarizationEmitter.sol";

/**
 * @title PQCWallet
 * @notice Quantum-resistant Ethereum wallet using hybrid ECDSA + Dilithium3 signatures.
 *         Every transfer requires both signatures. Integrates with Algorand notarization.
 */
contract PQCWallet is Ownable, ReentrancyGuard {

    IDilithiumVerifier   public verifier;
    NotarizationEmitter  public emitter;

    // PQC key registry: Ethereum address => Dilithium3 public key (1952 bytes)
    mapping(address => bytes)   public dilithiumPubKeys;
    mapping(address => bool)    public pqcRegistered;
    mapping(address => uint256) public nonces;

    // Threat score audit trail: payload hash => score
    mapping(bytes32 => uint8)   public transferThreatScores;

    // Max threat score allowed — owner-configurable
    uint8 public maxAllowedThreat = 79;

    event TransferExecuted(
        address indexed from,
        address indexed to,
        uint256 amount,
        uint8   threatScore,
        bool    pqcVerified,
        uint256 nonce
    );
    event PQCKeyRegistered(address indexed owner, bytes pubKey);
    event PQCKeyRevoked(address indexed owner);
    event MaxThreatUpdated(uint8 newMax);

    constructor(address _verifier) Ownable(msg.sender) {
        verifier = IDilithiumVerifier(_verifier);
    }

    /// @notice Set the notarization emitter (called after emitter deployment)
    function setEmitter(address _emitter) external onlyOwner {
        emitter = NotarizationEmitter(_emitter);
    }

    /// @notice Register a Dilithium3 public key for this Ethereum address
    function registerPQCKey(bytes calldata dilPubKey) external {
        require(dilPubKey.length == 1952, "PQCWallet: invalid Dilithium3 pubkey length");
        dilithiumPubKeys[msg.sender] = dilPubKey;
        pqcRegistered[msg.sender]   = true;
        emit PQCKeyRegistered(msg.sender, dilPubKey);
    }

    /// @notice Revoke PQC key (emergency use)
    function revokePQCKey() external {
        pqcRegistered[msg.sender] = false;
        emit PQCKeyRevoked(msg.sender);
    }

    /// @notice Transfer ETH with hybrid ECDSA + Dilithium3 verification
    function pqcTransfer(
        address     to,
        uint256     amount,
        bytes calldata ethSig,
        bytes calldata pqcSig,
        uint8       threatScore
    ) external payable nonReentrant {
        require(pqcRegistered[msg.sender],  "PQCWallet: PQC key not registered");
        require(to != address(0),           "PQCWallet: zero address recipient");
        require(amount > 0,                 "PQCWallet: zero amount");
        require(msg.value >= amount,        "PQCWallet: insufficient ETH sent");
        require(threatScore <= maxAllowedThreat, "PQCWallet: threat score too high");

        uint256 nonce   = nonces[msg.sender]++;
        bytes32 payload = keccak256(abi.encodePacked(
            msg.sender, to, amount, nonce, block.chainid
        ));

        // ── 1. Verify ECDSA signature ─────────────────────────────────────
        bytes32 ethHash = keccak256(abi.encodePacked(
            "\x19Ethereum Signed Message:\n32", payload
        ));
        require(
            _ecrecover(ethHash, ethSig) == msg.sender,
            "PQCWallet: invalid ECDSA signature"
        );

        // ── 2. Verify Dilithium3 PQC signature ────────────────────────────
        bool pqcOk = verifier.verify(
            dilithiumPubKeys[msg.sender],
            abi.encodePacked(payload),
            pqcSig
        );
        require(pqcOk, "PQCWallet: invalid PQC signature");

        // ── 3. Store threat score on-chain ────────────────────────────────
        transferThreatScores[payload] = threatScore;

        // ── 4. Execute transfer ───────────────────────────────────────────
        (bool ok,) = payable(to).call{value: amount}("");
        require(ok, "PQCWallet: ETH transfer failed");

        // Refund overpayment
        if (msg.value > amount) {
            (bool refundOk,) = payable(msg.sender).call{value: msg.value - amount}("");
            require(refundOk, "PQCWallet: refund failed");
        }

        emit TransferExecuted(msg.sender, to, amount, threatScore, true, nonce);

        // ── 5. Log to notarization emitter ────────────────────────────────
        if (address(emitter) != address(0)) {
            emitter.logTransfer(payload, msg.sender, to, amount, threatScore);
        }
    }

    /// @notice Transfer ERC-20 tokens with hybrid PQC verification
    function pqcTokenTransfer(
        address     token,
        address     to,
        uint256     amount,
        bytes calldata ethSig,
        bytes calldata pqcSig,
        uint8       threatScore
    ) external nonReentrant {
        require(pqcRegistered[msg.sender],  "PQCWallet: PQC key not registered");
        require(threatScore <= maxAllowedThreat, "PQCWallet: threat score too high");

        uint256 nonce   = nonces[msg.sender]++;
        bytes32 payload = keccak256(abi.encodePacked(
            msg.sender, token, to, amount, nonce, block.chainid
        ));

        bytes32 ethHash = keccak256(abi.encodePacked(
            "\x19Ethereum Signed Message:\n32", payload
        ));
        require(_ecrecover(ethHash, ethSig) == msg.sender, "PQCWallet: invalid ECDSA");

        bool pqcOk = verifier.verify(dilithiumPubKeys[msg.sender], abi.encodePacked(payload), pqcSig);
        require(pqcOk, "PQCWallet: invalid PQC signature");

        transferThreatScores[payload] = threatScore;
        require(IERC20(token).transferFrom(msg.sender, to, amount), "PQCWallet: token transfer failed");

        emit TransferExecuted(msg.sender, to, amount, threatScore, true, nonce);

        if (address(emitter) != address(0)) {
            emitter.logTransfer(payload, msg.sender, to, amount, threatScore);
        }
    }

    function setMaxAllowedThreat(uint8 _max) external onlyOwner {
        maxAllowedThreat = _max;
        emit MaxThreatUpdated(_max);
    }

    function _ecrecover(bytes32 hash, bytes calldata sig) internal pure returns (address) {
        require(sig.length == 65, "PQCWallet: invalid sig length");
        bytes32 r; bytes32 s; uint8 v;
        assembly {
            r := calldataload(sig.offset)
            s := calldataload(add(sig.offset, 32))
            v := byte(0, calldataload(add(sig.offset, 64)))
        }
        return ecrecover(hash, v, r, s);
    }
}
