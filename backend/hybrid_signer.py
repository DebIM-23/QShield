"""
hybrid_signer.py — ECDSA + Dilithium3 hybrid signing for every transfer.
Both signatures are required by PQCWallet.sol.
"""
import os
from web3 import Web3
from eth_account import Account
from eth_account.messages import encode_defunct
from pqc_keygen import DilithiumKeyManager


class HybridTransferSigner:
    """
    Produces dual ECDSA + Dilithium3 signatures for a transfer payload.
    The payload must exactly match the Solidity keccak256 layout in PQCWallet.sol.
    """

    def __init__(self, eth_private_key: str, dil_private_key_bytes: bytes):
        self.eth_account = Account.from_key(eth_private_key)
        self.dil_priv    = dil_private_key_bytes
        self.km          = DilithiumKeyManager()

    def build_payload(
        self,
        sender:   str,
        to:       str,
        amount:   int,
        nonce:    int,
        chain_id: int,
    ) -> bytes:
        """
        Matches Solidity:
          keccak256(abi.encodePacked(msg.sender, to, amount, nonce, block.chainid))
        """
        return Web3.solidity_keccak(
            ["address", "address", "uint256", "uint256", "uint256"],
            [sender, to, amount, nonce, chain_id],
        )

    def sign_transfer(
        self,
        to:       str,
        amount:   int,
        nonce:    int,
        chain_id: int = 11155111,  # Sepolia
    ) -> dict:
        payload = self.build_payload(
            self.eth_account.address, to, amount, nonce, chain_id
        )

        # 1. ECDSA (Ethereum personal_sign)
        eth_msg = encode_defunct(hexstr=payload.hex())
        eth_sig = self.eth_account.sign_message(eth_msg).signature.hex()

        # 2. Dilithium3 PQC signature
        pqc_sig = self.km.sign_payload(payload.hex(), self.dil_priv)

        return {
            "payload":    payload.hex(),
            "eth_sig":    eth_sig,
            "pqc_sig":    pqc_sig,
            "from":       self.eth_account.address,
            "to":         to,
            "amount":     amount,
            "nonce":      nonce,
            "chain_id":   chain_id,
        }

    def attest_pqc_for_verifier(self, payload_hex: str, pqc_sig_hex: str, pub_key_hex: str) -> str:
        """
        Sign the (pubKey, message, dilSig) tuple with ECDSA for DilithiumVerifier.sol.
        The backend submits this attestation so the contract can cache the result.
        """
        from web3 import Web3
        cache_key = Web3.solidity_keccak(
            ["bytes32", "bytes32", "bytes32"],
            [
                Web3.keccak(hexstr=pub_key_hex),
                Web3.keccak(hexstr=payload_hex),
                Web3.keccak(hexstr=pqc_sig_hex),
            ],
        )
        msg     = encode_defunct(hexstr=cache_key.hex())
        backend_sig = self.eth_account.sign_message(msg).signature.hex()
        return backend_sig
