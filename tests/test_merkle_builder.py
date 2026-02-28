"""
tests/test_merkle_builder.py
Run: pytest tests/test_merkle_builder.py -v
"""
import pytest, sys, os, sqlite3
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "bridge"))

from merkle_builder import MerkleBuilder, keccak256


def make_db():
    db = sqlite3.connect(":memory:")
    db.execute("""CREATE TABLE transfers (
        batch_id INTEGER, tx_hash TEXT PRIMARY KEY,
        sender TEXT, recipient TEXT, amount TEXT,
        threat_score INTEGER, block_number INTEGER, merkle_leaf TEXT DEFAULT ''
    )""")
    db.execute("""CREATE TABLE batches (
        batch_id INTEGER PRIMARY KEY, from_block INTEGER,
        to_block INTEGER, tx_count INTEGER,
        merkle_root TEXT DEFAULT '', algo_tx_id TEXT DEFAULT '', status TEXT DEFAULT 'pending'
    )""")
    db.commit()
    return db


def insert_transfers(db, batch_id, n=4):
    for i in range(n):
        db.execute(
            "INSERT INTO transfers VALUES (?,?,?,?,?,?,?,?)",
            (batch_id, f"0x{'aa' * 32[:64]}{i:02x}", f"0x{'11' * 20}", f"0x{'22' * 20}",
             str(1000000000000000000 * (i + 1)), 10 + i * 5, 1000 + i, "")
        )
    db.execute("INSERT INTO batches VALUES (?,?,?,?,?,?,?)", (batch_id, 1000, 1004, n, "", "", "pending"))
    db.commit()


def test_build_tree_single():
    mb = MerkleBuilder(None)
    leaf = keccak256(b"test")
    root, tree = mb._build_tree([leaf])
    assert len(root) == 32


def test_build_tree_multiple():
    mb     = MerkleBuilder(None)
    leaves = [keccak256(f"leaf{i}".encode()) for i in range(8)]
    root, tree = mb._build_tree(leaves)
    assert len(root) == 32
    assert len(tree) > 1


def test_inclusion_proof_valid():
    mb     = MerkleBuilder(None)
    leaves = [keccak256(f"leaf{i}".encode()) for i in range(8)]
    root, tree = mb._build_tree(leaves)
    for i in range(8):
        proof = mb._inclusion_proof(i, tree)
        assert mb.verify_proof(leaves[i], proof, root.hex()), f"Proof failed for leaf {i}"


def test_inclusion_proof_invalid():
    mb     = MerkleBuilder(None)
    leaves = [keccak256(f"leaf{i}".encode()) for i in range(4)]
    root, tree = mb._build_tree(leaves)
    wrong_leaf = keccak256(b"wrong")
    proof = mb._inclusion_proof(0, tree)
    assert not mb.verify_proof(wrong_leaf, proof, root.hex())
