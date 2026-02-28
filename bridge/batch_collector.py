"""
BatchCollector — bridge/batch_collector.py
Watches Ethereum for TransferLogged + BatchReady events from NotarizationEmitter.
Buffers transfer records in SQLite. Triggers MerkleBuilder on each BatchReady.
"""
import os, time, json, sqlite3, logging
from web3 import Web3
from dotenv import load_dotenv

load_dotenv()
logging.basicConfig(level=logging.INFO, format="%(asctime)s [BatchCollector] %(message)s")
log = logging.getLogger(__name__)

ETH_RPC_URL    = os.getenv("ETH_RPC_URL",   "https://rpc.sepolia.ethpandaops.io")
EMITTER_ADDR   = os.getenv("NOTARIZATION_EMITTER_ADDRESS")
DB_PATH        = os.getenv("DB_PATH", "data/transfer_batch.db")
POLL_INTERVAL  = int(os.getenv("POLL_INTERVAL_SECS", "12"))

EMITTER_ABI = [
    {
        "name": "TransferLogged", "type": "event",
        "inputs": [
            {"name": "batchId",     "type": "uint256", "indexed": True},
            {"name": "txHash",      "type": "bytes32",  "indexed": False},
            {"name": "from",        "type": "address",  "indexed": True},
            {"name": "to",          "type": "address",  "indexed": True},
            {"name": "amount",      "type": "uint256",  "indexed": False},
            {"name": "threatScore", "type": "uint8",    "indexed": False},
            {"name": "blockNumber", "type": "uint256",  "indexed": False},
        ]
    },
    {
        "name": "BatchReady", "type": "event",
        "inputs": [
            {"name": "batchId",   "type": "uint256", "indexed": True},
            {"name": "fromBlock", "type": "uint256", "indexed": False},
            {"name": "toBlock",   "type": "uint256", "indexed": False},
            {"name": "count",     "type": "uint256", "indexed": False},
        ]
    },
]


def init_db(path: str) -> sqlite3.Connection:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    conn = sqlite3.connect(path, check_same_thread=False)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS transfers (
            batch_id     INTEGER,
            tx_hash      TEXT PRIMARY KEY,
            sender       TEXT,
            recipient    TEXT,
            amount       TEXT,
            threat_score INTEGER,
            block_number INTEGER,
            merkle_leaf  TEXT DEFAULT ''
        )
    """)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS batches (
            batch_id     INTEGER PRIMARY KEY,
            from_block   INTEGER,
            to_block     INTEGER,
            tx_count     INTEGER,
            merkle_root  TEXT DEFAULT '',
            algo_tx_id   TEXT DEFAULT '',
            status       TEXT DEFAULT 'pending'
        )
    """)
    conn.commit()
    return conn


class BatchCollector:
    def __init__(self):
        assert EMITTER_ADDR, "Set NOTARIZATION_EMITTER_ADDRESS in .env"
        self.w3      = Web3(Web3.HTTPProvider(ETH_RPC_URL))
        self.emitter = self.w3.eth.contract(
            address=Web3.to_checksum_address(EMITTER_ADDR),
            abi=EMITTER_ABI
        )
        self.db         = init_db(DB_PATH)
        self.from_block = self.w3.eth.block_number
        log.info(f"Connected to Ethereum. Starting from block {self.from_block}")

    def run(self):
        log.info("Watching for Ethereum transfer events...")
        while True:
            try:
                to_block = self.w3.eth.block_number
                if to_block <= self.from_block:
                    time.sleep(POLL_INTERVAL)
                    continue

                # Collect TransferLogged events
                logs = self.emitter.events.TransferLogged.get_logs(
                    fromBlock=self.from_block, toBlock=to_block
                )
                for evt in logs:
                    self._store_transfer(evt)

                # Check for BatchReady
                batch_logs = self.emitter.events.BatchReady.get_logs(
                    fromBlock=self.from_block, toBlock=to_block
                )
                for evt in batch_logs:
                    bid = evt.args.batchId
                    log.info(f"BatchReady #{bid} — {evt.args.count} transfers")
                    self._store_batch_meta(bid, evt.args.fromBlock, evt.args.toBlock, evt.args.count)
                    self._trigger_merkle(bid)

                self.from_block = to_block + 1
                time.sleep(POLL_INTERVAL)

            except Exception as e:
                log.error(f"Error in poll loop: {e}")
                time.sleep(POLL_INTERVAL * 2)

    def _store_transfer(self, evt):
        args = evt.args
        tx_hash = "0x" + args.txHash.hex()
        try:
            self.db.execute(
                "INSERT OR IGNORE INTO transfers "
                "(batch_id,tx_hash,sender,recipient,amount,threat_score,block_number) "
                "VALUES (?,?,?,?,?,?,?)",
                (args.batchId, tx_hash, args["from"], args.to,
                 str(args.amount), args.threatScore, evt.blockNumber)
            )
            self.db.commit()
            log.info(f"  Logged tx {tx_hash[:18]}... batch #{args.batchId}")
        except Exception as e:
            log.error(f"  DB error storing transfer: {e}")

    def _store_batch_meta(self, batch_id, from_block, to_block, count):
        self.db.execute(
            "INSERT OR IGNORE INTO batches (batch_id,from_block,to_block,tx_count) VALUES (?,?,?,?)",
            (batch_id, from_block, to_block, count)
        )
        self.db.commit()

    def _trigger_merkle(self, batch_id: int):
        from merkle_builder import MerkleBuilder
        MerkleBuilder(self.db).build_and_relay(batch_id)


if __name__ == "__main__":
    BatchCollector().run()
