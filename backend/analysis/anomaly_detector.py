"""analysis/anomaly_detector.py"""
import os, httpx, logging
import numpy as np
log = logging.getLogger(__name__)

class AnomalyDetector:
    async def score(self, sender: str, to: str, amount_wei: int) -> dict:
        flags = []
        score = 0
        history = await self._get_history(sender)
        if len(history) < 3:
            return {"score": 15, "flags": ["Insufficient history — new wallet"], "detector": "anomaly"}
        amounts = np.array([int(h.get("value", 0)) for h in history], dtype=float)
        mean, std = amounts.mean(), amounts.std()
        z = abs(amount_wei - mean) / (std + 1e-9)
        if z > 3:
            score += 50
            flags.append(f"Amount z-score {z:.1f} — extreme outlier")
        known = {h.get("to","").lower() for h in history}
        if to.lower() not in known:
            score += 20
            flags.append("First-time recipient")
        if len(history) > 0:
            latest_ts = int(history[0].get("timeStamp", 0))
            recent = [h for h in history if latest_ts - int(h.get("timeStamp",0)) < 600]
            if len(recent) > 5:
                score += 30
                flags.append(f"High frequency: {len(recent)} txns in last 10 min")
        return {"score": min(score, 100), "flags": flags, "detector": "anomaly"}

    async def _get_history(self, address: str) -> list:
        key = os.getenv("ETHERSCAN_API_KEY", "")
        url = (f"https://api-sepolia.etherscan.io/api?module=account&action=txlist"
               f"&address={address}&startblock=0&endblock=99999999"
               f"&sort=desc&offset=50&page=1&apikey={key}")
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                r = await client.get(url)
                data = r.json()
                if data.get("status") == "1":
                    return data.get("result", [])
        except Exception as e:
            log.warning(f"Etherscan error: {e}")
        return []
