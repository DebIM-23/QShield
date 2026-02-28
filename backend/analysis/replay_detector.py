"""analysis/replay_detector.py"""
import os, logging
from web3 import Web3
log = logging.getLogger(__name__)

# In-memory replay cache (replace with Redis in production)
_seen_payloads: set = set()

class ReplayDetector:
    async def score(self, sender: str, nonce: int, payload_hash: str, chain_id: int) -> dict:
        flags = []
        score = 0
        # 1. Check on-chain nonce
        try:
            rpc = os.getenv("ETH_RPC_URL", "")
            if rpc:
                w3 = Web3(Web3.HTTPProvider(rpc))
                expected = w3.eth.get_transaction_count(Web3.to_checksum_address(sender))
                if nonce < expected:
                    score += 90
                    flags.append(f"Stale nonce: got {nonce}, on-chain is {expected}")
                elif nonce > expected + 5:
                    score += 40
                    flags.append(f"Future nonce {nonce} (expected ~{expected}) — suspicious gap")
        except Exception as e:
            log.warning(f"Nonce check error: {e}")
        # 2. Duplicate payload hash
        cache_key = f"{chain_id}:{payload_hash}"
        if cache_key in _seen_payloads:
            score += 100
            flags.append("Duplicate payload hash — replay attack")
        else:
            _seen_payloads.add(cache_key)
            if len(_seen_payloads) > 50000:
                _seen_payloads.clear()
        # 3. Chain ID mismatch
        if chain_id not in [1, 11155111]:
            score += 50
            flags.append(f"Unexpected chain ID: {chain_id}")
        return {"score": min(score, 100), "flags": flags, "detector": "replay"}
