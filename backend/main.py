"""
QuantumShield Backend — FastAPI entry point
Endpoints:
  POST /api/sign          — hybrid ECDSA + Dilithium3 signing
  POST /api/analyze       — Crypto Analysis Engine
  GET  /api/verify/{tx}   — Merkle proof verification against Algorand
  POST /api/keys/register — register PQC key on Ethereum
  GET  /api/batches       — list batch history
  GET  /api/health        — health check
"""
import os, logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()
logging.basicConfig(level=logging.INFO)

app = FastAPI(
    title       = "QuantumShield API",
    description = "PQC + Crypto Analysis backend for QuantumShield Wallet",
    version     = "2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins     = ["*"],
    allow_credentials = True,
    allow_methods     = ["*"],
    allow_headers     = ["*"],
)

# ── Register routers ──────────────────────────────────────────────────────────
from routes.sign    import router as sign_router
from routes.analyze import router as analyze_router
from routes.verify  import router as verify_router
from routes.keys    import router as keys_router
from routes.batches import router as batches_router

app.include_router(sign_router,    prefix="/api")
app.include_router(analyze_router, prefix="/api")
app.include_router(verify_router,  prefix="/api")
app.include_router(keys_router,    prefix="/api")
app.include_router(batches_router, prefix="/api")


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "QuantumShield v2"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
