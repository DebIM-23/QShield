"""
AlgorandRelay — bridge/algorand_relay.py
Submits one Algorand transaction per Ethereum batch.
Carries: merkle_root, ETH block range, batch size, max threat score.
Cost: ~0.001 ALGO per batch.
"""
import os, base64, sqlite3, logging
from algosdk.v2client import algod
from algosdk import transaction, account, mnemonic as algo_mnemonic
from dotenv import load_dotenv

load_dotenv()
log = logging.getLogger(__name__)

ALGOD_URL  = os.getenv("ALGOD_URL",   "https://testnet-api.algonode.cloud")
ALGOD_TOKEN= os.getenv("ALGOD_TOKEN", "")
APP_ID     = int(os.getenv("NOTARIZATION_APP_ID", "0"))
MNEMONIC   = os.getenv("RELAY_MNEMONIC")


class AlgorandRelay:
    def __init__(self):
        assert MNEMONIC, "Set RELAY_MNEMONIC in .env"
        assert APP_ID,   "Set NOTARIZATION_APP_ID in .env"
        self.client   = algod.AlgodClient(ALGOD_TOKEN, ALGOD_URL)
        self.priv_key = algo_mnemonic.to_private_key(MNEMONIC)
        self.address  = account.address_from_private_key(self.priv_key)

    def submit_batch(
        self,
        batch_id:    int,
        merkle_root: str,
        from_block:  int,
        to_block:    int,
        batch_size:  int,
        max_threat:  int,
        db:          sqlite3.Connection = None,
    ) -> str:
        log.info(f"Submitting batch #{batch_id} to Algorand...")
        sp = self.client.suggested_params()

        txn = transaction.ApplicationCallTxn(
            sender      = self.address,
            sp          = sp,
            index       = APP_ID,
            on_complete = transaction.OnComplete.NoOpOC,
            app_args    = [
                b"notarize",
                batch_id.to_bytes(8, "big"),
                bytes.fromhex(merkle_root),
                from_block.to_bytes(8,  "big"),
                to_block.to_bytes(8,    "big"),
                batch_size.to_bytes(4,  "big"),
                bytes([max_threat]),
            ],
        )

        signed    = txn.sign(self.priv_key)
        tx_id     = self.client.send_transaction(signed)
        result    = transaction.wait_for_confirmation(self.client, tx_id, 4)
        algo_round= result["confirmed-round"]

        log.info(
            f"Batch #{batch_id} anchored on Algorand. "
            f"TxID: {tx_id}  Round: {algo_round}  "
            f"Merkle: {merkle_root[:16]}..."
        )

        if db:
            db.execute(
                "UPDATE batches SET algo_tx_id=?, status='anchored' WHERE batch_id=?",
                (tx_id, batch_id)
            )
            db.commit()

        return tx_id

    def fetch_batch_root(self, batch_id: int) -> str | None:
        """Fetch a Merkle root from Algorand global state."""
        try:
            state = self.client.application_info(APP_ID)["params"]["global-state"]
            key_b64 = base64.b64encode(batch_id.to_bytes(8, "big")).decode()
            for kv in state:
                if kv["key"] == key_b64:
                    packed = base64.b64decode(kv["value"]["bytes"])
                    return packed[:32].hex()   # first 32 bytes = Merkle root
        except Exception as e:
            log.error(f"Failed to fetch batch root from Algorand: {e}")
        return None
