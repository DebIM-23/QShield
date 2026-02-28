"""routes/keys.py — PQC key generation endpoint"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from pqc_keygen import DilithiumKeyManager
router = APIRouter()

class KeyGenResponse(BaseModel):
    public:    str
    algorithm: str
    pub_key_length: int

@router.post("/keys/generate", response_model=KeyGenResponse)
async def generate_key():
    try:
        km  = DilithiumKeyManager()
        kp  = km.generate_keypair()
        return KeyGenResponse(public=kp["public"], algorithm=kp["algorithm"], pub_key_length=len(bytes.fromhex(kp["public"])))
    except Exception as e:
        raise HTTPException(500, str(e))
