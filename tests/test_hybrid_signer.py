"""
tests/test_hybrid_signer.py
Run: pytest tests/test_hybrid_signer.py -v
"""
import pytest, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from pqc_keygen import DilithiumKeyManager


def test_generate_keypair():
    km = DilithiumKeyManager()
    kp = km.generate_keypair()
    assert "public"  in kp
    assert "private" in kp
    assert len(bytes.fromhex(kp["public"]))  == 1952
    assert kp["algorithm"] == "Dilithium3"


def test_sign_and_verify():
    km      = DilithiumKeyManager()
    kp      = km.generate_keypair()
    payload = "a" * 64  # 32 bytes hex
    sig     = km.sign_payload(payload, bytes.fromhex(kp["private"]))
    assert km.verify_signature(kp["public"], payload, sig)


def test_wrong_key_fails():
    km   = DilithiumKeyManager()
    kp1  = km.generate_keypair()
    kp2  = km.generate_keypair()
    payload = "b" * 64
    sig  = km.sign_payload(payload, bytes.fromhex(kp1["private"]))
    # Verifying with wrong public key should fail
    assert not km.verify_signature(kp2["public"], payload, sig)


def test_encrypt_decrypt_key():
    km       = DilithiumKeyManager()
    kp       = km.generate_keypair()
    password = "test_password_123!"
    enc      = km.encrypt_private_key(kp["private"], password)
    assert "encrypted_key" in enc
    assert "salt" in enc
    decrypted = km.decrypt_private_key(enc, password)
    assert decrypted.hex() == kp["private"]


def test_wrong_password_fails():
    km       = DilithiumKeyManager()
    kp       = km.generate_keypair()
    enc      = km.encrypt_private_key(kp["private"], "correct_password")
    with pytest.raises(Exception):
        km.decrypt_private_key(enc, "wrong_password")
