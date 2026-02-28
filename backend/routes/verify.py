"""routes/verify.py — Merkle proof verification against Algorand"""
import os, json, sqlite3, hashlib
from fastapi import APIRouter, HTTPException
router = APIRouter()
DB_PATH = os.getenv("DB_PATH", "data/transfer_batch.db")

def keccak256(data: bytes) -> bytes:
    return hashlib.sha3_256(data).digest()

def _compute_leaf(tx_hash, sender, recipient, amount, threat, block_num) -> bytes:
    raw = (
        bytes.fromhex(tx_hash.lstrip("0x").zfill(64)) +
        bytes.fromhex(sender.lstrip("0x").zfill(40)) +
        bytes.fromhex(recipient.lstrip("0x").zfill(40)) +
        int(amount).to_bytes(32, "big") +
        int(threat).to_bytes(1, "big") +
        int(block_num).to_bytes(32, "big")
    )
    return keccak256(raw)

def _verify_proof(leaf: bytes, proof: list, root: str) -> bool:
    current = leaf
    for sibling_hex in proof:
        sibling = bytes.fromhex(sibling_hex)
        current = keccak256(current + sibling) if current <= sibling else keccak256(sibling + current)
    return current.hex() == root

def _fetch_algo_root(batch_id: int) -> str:
    import base64
    from algosdk.v2client import algod
    app_id  = int(os.getenv("NOTARIZATION_APP_ID", "0"))
    client  = algod.AlgodClient(os.getenv("ALGOD_TOKEN",""), os.getenv("ALGOD_URL","https://testnet-api.algonode.cloud"))
    state   = client.application_info(app_id)["params"]["global-state"]
    key_b64 = base64.b64encode(batch_id.to_bytes(8, "big")).decode()
    for kv in state:
        if kv["key"] == key_b64:
            packed = base64.b64decode(kv["value"]["bytes"])
            return packed[:32].hex()
    raise HTTPException(404, f"Batch #{batch_id} not found on Algorand")

@router.get("/verify/{tx_hash}")
async def verify_transfer(tx_hash: str):
    try:
        db  = sqlite3.connect(DB_PATH)
        row = db.execute(
            "SELECT batch_id,sender,recipient,amount,threat_score,block_number,merkle_leaf "
            "FROM transfers WHERE tx_hash=?", (tx_hash,)
        ).fetchone()
        if not row:
            raise HTTPException(404, "Transfer not found in batch DB")
        batch_id, sender, recipient, amount, threat, block, proof_json = row
        proof    = json.loads(proof_json) if proof_json else []
        algo_root= _fetch_algo_root(batch_id)
        leaf     = _compute_leaf(tx_hash, sender, recipient, amount, threat, block)
        verified = _verify_proof(leaf, proof, algo_root)
        return {
            "tx_hash": tx_hash, "batch_id": batch_id, "verified": verified,
            "algo_root": algo_root, "merkle_proof_depth": len(proof),
            "threat_score": threat, "block_number": block,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))
