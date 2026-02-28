"""routes/batches.py — batch history endpoint"""
import os, sqlite3
from fastapi import APIRouter
router = APIRouter()
DB_PATH = os.getenv("DB_PATH", "data/transfer_batch.db")

@router.get("/batches")
async def list_batches(limit: int = 20):
    try:
        db   = sqlite3.connect(DB_PATH)
        rows = db.execute(
            "SELECT batch_id,from_block,to_block,tx_count,merkle_root,algo_tx_id,status "
            "FROM batches ORDER BY batch_id DESC LIMIT ?", (limit,)
        ).fetchall()
        return [{"batch_id": r[0], "from_block": r[1], "to_block": r[2],
                 "tx_count": r[3], "merkle_root": r[4], "algo_tx_id": r[5], "status": r[6]}
                for r in rows]
    except Exception:
        return []

@router.get("/batches/stats")
async def batch_stats():
    try:
        db = sqlite3.connect(DB_PATH)
        total    = db.execute("SELECT COUNT(*) FROM batches").fetchone()[0]
        anchored = db.execute("SELECT COUNT(*) FROM batches WHERE status='anchored'").fetchone()[0]
        tx_total = db.execute("SELECT COUNT(*) FROM transfers").fetchone()[0]
        return {"total_batches": total, "anchored_batches": anchored, "total_transfers": tx_total}
    except Exception:
        return {"total_batches": 0, "anchored_batches": 0, "total_transfers": 0}
