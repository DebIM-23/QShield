"""
MerkleBuilder — bridge/merkle_builder.py
Builds a Merkle tree from a batch of transfer records.
Computes inclusion proofs, stores in SQLite, passes root to AlgorandRelay.
"""
import hashlib, json, sqlite3, logging
from typing import List, Tuple

log = logging.getLogger(__name__)


def keccak256(data: bytes) -> bytes:
    """SHA3-256 used as keccak256 approximation (matches Solidity layout)."""
    return hashlib.sha3_256(data).digest()


class MerkleBuilder:
    def __init__(self, db: sqlite3.Connection):
        self.db = db

    def _leaf(self, tx_hash: str, sender: str, recipient: str,
               amount: str, threat_score: int, block_num: int) -> bytes:
        """
        keccak256(txHash | sender | recipient | amount | threatScore | blockNum)
        Layout mirrors Solidity abi.encodePacked.
        """
        raw = (
            bytes.fromhex(tx_hash.lstrip("0x").zfill(64)) +
            bytes.fromhex(sender.lstrip("0x").zfill(40)) +
            bytes.fromhex(recipient.lstrip("0x").zfill(40)) +
            int(amount).to_bytes(32, "big") +
            threat_score.to_bytes(1, "big") +
            block_num.to_bytes(32, "big")
        )
        return keccak256(raw)

    def _build_tree(self, leaves: List[bytes]) -> Tuple[bytes, List[List[bytes]]]:
        if not leaves:
            return b"\x00" * 32, []
        # Pad to even number
        if len(leaves) % 2 == 1:
            leaves = leaves + [leaves[-1]]
        tree = [list(leaves)]
        while len(tree[-1]) > 1:
            layer = tree[-1]
            next_layer = [
                keccak256(layer[i] + layer[i + 1])
                for i in range(0, len(layer), 2)
            ]
            tree.append(next_layer)
        return tree[-1][0], tree  # (root, full_tree)

    def _inclusion_proof(self, index: int, tree: List[List[bytes]]) -> List[str]:
        proof = []
        for layer in tree[:-1]:
            sibling_idx = index ^ 1
            if sibling_idx < len(layer):
                proof.append(layer[sibling_idx].hex())
            index //= 2
        return proof

    def verify_proof(self, leaf: bytes, proof: List[str], root: str) -> bool:
        """Verify a Merkle inclusion proof against a known root."""
        current = leaf
        for sibling_hex in proof:
            sibling = bytes.fromhex(sibling_hex)
            if current <= sibling:
                current = keccak256(current + sibling)
            else:
                current = keccak256(sibling + current)
        return current.hex() == root

    def build_and_relay(self, batch_id: int):
        rows = self.db.execute(
            "SELECT tx_hash, sender, recipient, amount, threat_score, block_number "
            "FROM transfers WHERE batch_id=? ORDER BY rowid",
            (batch_id,)
        ).fetchall()

        if not rows:
            log.warning(f"Batch #{batch_id} is empty — skipping.")
            return

        log.info(f"Building Merkle tree for batch #{batch_id} ({len(rows)} transfers)")

        leaves   = [self._leaf(*r) for r in rows]
        root, tree = self._build_tree(leaves)
        max_threat = max(r[4] for r in rows)

        # Store inclusion proofs in DB
        for i, row in enumerate(rows):
            proof = self._inclusion_proof(i, tree)
            self.db.execute(
                "UPDATE transfers SET merkle_leaf=? WHERE tx_hash=?",
                (json.dumps(proof), row[0])
            )
        self.db.execute(
            "UPDATE batches SET merkle_root=?, status='merkle_built' WHERE batch_id=?",
            (root.hex(), batch_id)
        )
        self.db.commit()

        log.info(f"Batch #{batch_id} Merkle root: {root.hex()[:24]}...")

        # Get block range from DB
        meta = self.db.execute(
            "SELECT from_block, to_block, tx_count FROM batches WHERE batch_id=?",
            (batch_id,)
        ).fetchone()

        from_block = meta[0] if meta else rows[0][5]
        to_block   = meta[1] if meta else rows[-1][5]

        from algorand_relay import AlgorandRelay
        AlgorandRelay().submit_batch(
            batch_id    = batch_id,
            merkle_root = root.hex(),
            from_block  = from_block,
            to_block    = to_block,
            batch_size  = len(rows),
            max_threat  = max_threat,
            db          = self.db,
        )
