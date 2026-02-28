"""routes/sign.py — Hybrid signing endpoint"""
import os
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from web3 import Web3
from hybrid_signer import HybridTransferSigner
from pqc_keygen import DilithiumKeyManager

router = APIRouter()

class SignRequest(BaseModel):
    to:           str
    amount_wei:   int
    nonce:        int
    chain_id:     int = 11155111
    dil_priv_hex: str   # hex-encoded Dilithium3 private key (dev only — use wasm in prod)
    eth_priv_key: str   # hex-encoded ETH private key (dev only)

class SignResponse(BaseModel):
    payload:      str
    eth_sig:      str
    pqc_sig:      str
    backend_sig:  str   # for DilithiumVerifier.sol attestation
    from_address: str

@router.post("/sign", response_model=SignResponse)
async def sign_transfer(req: SignRequest):
    try:
        signer = HybridTransferSigner(
            eth_private_key    = req.eth_priv_key,
            dil_private_key_bytes = bytes.fromhex(req.dil_priv_hex),
        )
        result = signer.sign_transfer(req.to, req.amount_wei, req.nonce, req.chain_id)
        # Produce backend attestation for verifier contract
        w3 = Web3()
        km = DilithiumKeyManager()
        pub_hex = km.sign_payload  # just for type hint
        backend_sig = signer.attest_pqc_for_verifier(
            result["payload"], result["pqc_sig"],
            req.dil_priv_hex  # in prod this would be the pubkey
        )
        return SignResponse(
            payload      = result["payload"],
            eth_sig      = result["eth_sig"],
            pqc_sig      = result["pqc_sig"],
            backend_sig  = backend_sig,
            from_address = result["from"],
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
