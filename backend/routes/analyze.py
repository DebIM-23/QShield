"""routes/analyze.py — Crypto Analysis Engine endpoint"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from analysis.engine import analyze

router = APIRouter()

class AnalyzeRequest(BaseModel):
    sender:       str
    to:           str
    amount_wei:   int
    nonce:        int
    payload_hash: str
    chain_id:     int = 11155111
    contacts:     list[str] = []

@router.post("/analyze")
async def analyze_transfer(req: AnalyzeRequest):
    try:
        return await analyze(
            sender       = req.sender,
            to           = req.to,
            amount_wei   = req.amount_wei,
            nonce        = req.nonce,
            payload_hash = req.payload_hash,
            chain_id     = req.chain_id,
            contacts     = req.contacts,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
