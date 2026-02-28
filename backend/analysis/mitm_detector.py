"""analysis/mitm_detector.py"""
import difflib, logging, os
from web3 import Web3
log = logging.getLogger(__name__)

class MITMDetector:
    async def score(self, sender: str, to: str, contacts: list) -> dict:
        flags = []
        score = 0
        # 1. Look-alike address (address confusion / vanity poisoning)
        for contact in contacts:
            try:
                sim = difflib.SequenceMatcher(None, to.lower(), contact.lower()).ratio()
                if 0.85 < sim < 1.0:
                    score += 70
                    flags.append(f"Look-alike address vs contact {contact[:12]}...")
            except Exception:
                pass
        # 2. Prefix/suffix poisoning
        prefix_match = [c for c in contacts
                        if c[:8].lower() == to[:8].lower() and c.lower() != to.lower()]
        if prefix_match:
            score += 60
            flags.append("Address prefix poisoning suspected")
        # 3. Chain ID sanity check
        try:
            rpc = os.getenv("ETH_RPC_URL", "")
            if rpc:
                w3 = Web3(Web3.HTTPProvider(rpc))
                live_chain = w3.eth.chain_id
                if live_chain not in [1, 11155111]:
                    score += 80
                    flags.append(f"Unexpected chain ID {live_chain} — possible RPC hijack")
        except Exception as e:
            log.warning(f"Chain ID check error: {e}")
        return {"score": min(score, 100), "flags": flags, "detector": "mitm_spoofing"}
