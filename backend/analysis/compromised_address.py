"""
analysis/compromised_address.py
"""
import httpx, logging, os
log = logging.getLogger(__name__)

class CompromisedAddressDetector:
    async def score(self, address: str) -> dict:
        flags = []
        score = 0
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                r = await client.get(
                    f"https://api.forta.network/alerts"
                    f"?severity=CRITICAL&addresses={address}&limit=5"
                )
                if r.status_code == 200:
                    alerts = r.json().get("alerts", [])
                    if alerts:
                        score += min(60, len(alerts) * 20)
                        flags.append(f"Forta: {len(alerts)} critical alerts")
        except Exception as e:
            log.warning(f"Forta API error: {e}")
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                r = await client.get(
                    f"https://api.chainabuse.com/v0/reports?address={address}",
                    headers={"x-api-key": os.getenv("CHAINABUSE_API_KEY", "")}
                )
                if r.status_code == 200:
                    reports = r.json().get("reports", [])
                    if reports:
                        score += min(40, len(reports) * 15)
                        flags.append(f"Chainabuse: {len(reports)} reports")
        except Exception as e:
            log.warning(f"Chainabuse API error: {e}")
        return {"score": min(score, 100), "flags": flags, "detector": "compromised_address"}
