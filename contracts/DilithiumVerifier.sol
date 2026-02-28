// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./interfaces/IDilithiumVerifier.sol";

/**
 * @title DilithiumVerifier
 * @notice On-chain Dilithium3 signature verifier.
 *
 * NOTE: Full on-chain Dilithium3 verification exceeds practical EVM gas limits.
 * This contract uses a trusted off-chain verifier pattern during development:
 * - The backend verifies the PQC signature and submits a signed attestation.
 * - The contract verifies the attestation came from a trusted verifier address.
 *
 * For production: replace with a ZK-SNARK proof of valid Dilithium3 signature,
 * or use an EVM precompile when available (EIP proposals pending).
 */
contract DilithiumVerifier is IDilithiumVerifier {

    address public trustedBackend;
    address public owner;

    // Cache of verified (pubKeyHash, msgHash, sigHash) => true
    mapping(bytes32 => bool) public verifiedCache;

    event VerificationCached(bytes32 indexed cacheKey, address verifiedBy);

    modifier onlyOwner() {
        require(msg.sender == owner, "DilithiumVerifier: not owner");
        _;
    }

    constructor(address _trustedBackend) {
        trustedBackend = _trustedBackend;
        owner          = msg.sender;
    }

    /**
     * @notice Submit a backend-signed attestation that a Dilithium3 sig is valid.
     *         Backend signs: keccak256(pubKey, message, signature) with its ETH key.
     */
    function submitVerification(
        bytes  calldata pubKey,
        bytes  calldata message,
        bytes  calldata dilSig,
        bytes  calldata backendSig
    ) external {
        bytes32 cacheKey = keccak256(abi.encodePacked(
            keccak256(pubKey), keccak256(message), keccak256(dilSig)
        ));

        bytes32 attestHash = keccak256(abi.encodePacked(
            "\x19Ethereum Signed Message:\n32", cacheKey
        ));

        address signer = _recover(attestHash, backendSig);
        require(signer == trustedBackend, "DilithiumVerifier: invalid backend attestation");

        verifiedCache[cacheKey] = true;
        emit VerificationCached(cacheKey, signer);
    }

    /**
     * @notice Check if a Dilithium3 signature has been verified and cached.
     */
    function verify(
        bytes calldata pubKey,
        bytes calldata message,
        bytes calldata dilSig
    ) external view override returns (bool) {
        bytes32 cacheKey = keccak256(abi.encodePacked(
            keccak256(pubKey), keccak256(message), keccak256(dilSig)
        ));
        return verifiedCache[cacheKey];
    }

    function setTrustedBackend(address _backend) external onlyOwner {
        trustedBackend = _backend;
    }

    function _recover(bytes32 hash, bytes calldata sig) internal pure returns (address) {
        require(sig.length == 65, "DilithiumVerifier: bad sig length");
        bytes32 r; bytes32 s; uint8 v;
        assembly {
            r := calldataload(sig.offset)
            s := calldataload(add(sig.offset, 32))
            v := byte(0, calldataload(add(sig.offset, 64)))
        }
        return ecrecover(hash, v, r, s);
    }
}
