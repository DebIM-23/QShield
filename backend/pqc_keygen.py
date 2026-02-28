"""
pqc_keygen.py — Dilithium3 key generation, encryption, and management.
Private keys never leave the client in production (use liboqs-wasm).
This module handles server-side key ops for development/testing.
"""
import os, json
from cryptography.fernet import Fernet
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt
import oqs


class DilithiumKeyManager:
    ALGORITHM = "Dilithium3"

    def generate_keypair(self) -> dict:
        """Generate a fresh Dilithium3 keypair. Returns hex-encoded keys."""
        with oqs.Signature(self.ALGORITHM) as signer:
            pub_key  = signer.generate_keypair()
            priv_key = signer.export_secret_key()
        return {
            "public":  pub_key.hex(),
            "private": priv_key.hex(),
            "algorithm": self.ALGORITHM,
        }

    def encrypt_private_key(self, priv_key_hex: str, password: str) -> dict:
        """
        Encrypt Dilithium3 private key with user password.
        Uses Scrypt KDF + Fernet (AES-128-CBC + HMAC-SHA256).
        """
        salt    = os.urandom(16)
        kdf     = Scrypt(salt=salt, length=32, n=2**20, r=8, p=1)
        key     = kdf.derive(password.encode())
        fernet  = Fernet(self._b64key(key))
        enc     = fernet.encrypt(bytes.fromhex(priv_key_hex))
        return {
            "encrypted_key": enc.hex(),
            "salt":          salt.hex(),
            "kdf":           "scrypt",
            "n":             2**20,
        }

    def decrypt_private_key(self, enc_data: dict, password: str) -> bytes:
        """Decrypt and return raw private key bytes."""
        salt   = bytes.fromhex(enc_data["salt"])
        n      = enc_data.get("n", 2**20)
        kdf    = Scrypt(salt=salt, length=32, n=n, r=8, p=1)
        key    = kdf.derive(password.encode())
        fernet = Fernet(self._b64key(key))
        return fernet.decrypt(bytes.fromhex(enc_data["encrypted_key"]))

    def _b64key(self, raw: bytes) -> bytes:
        import base64
        return base64.urlsafe_b64encode(raw)

    def sign_payload(self, payload_hex: str, priv_key_bytes: bytes) -> str:
        """Sign a 32-byte payload with Dilithium3. Returns hex signature."""
        with oqs.Signature(self.ALGORITHM) as signer:
            signer.load_secret_key(priv_key_bytes)
            sig = signer.sign(bytes.fromhex(payload_hex))
        return sig.hex()

    def verify_signature(self, pub_key_hex: str, payload_hex: str, sig_hex: str) -> bool:
        """Verify a Dilithium3 signature."""
        with oqs.Signature(self.ALGORITHM) as verifier:
            return verifier.verify(
                bytes.fromhex(payload_hex),
                bytes.fromhex(sig_hex),
                bytes.fromhex(pub_key_hex),
            )


key_manager = DilithiumKeyManager()
