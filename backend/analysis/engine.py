"""
analysis/engine.py — Crypto Analysis Engine orchestrator.
Runs all 4 detectors concurrently and returns weighted threat score.
"""
import asyncio, logging
from .compromised_address import CompromisedAddressDetector
from .anomaly_detector    import AnomalyDetector
from .mitm_detector       import MITMDetector
from .replay_detector     import ReplayDetector

log = logging.getLogger(__name__)

WEIGHTS = {
    "compromised_address": 0.35,
    "anomaly":             0.25,
    "mitm_spoofing":       0.25,
    "replay":              0.15,
}

THRESHOLD_BLOCK  = 80
THRESHOLD_WARN   = 40


async def analyze(
    sender:       str,
    to:           str,
    amount_wei:   int,
    nonce:        int,
    payload_hash: str,
    chain_id:     int,
    contacts:     list = None,
) -> dict:
    contacts = contacts or []

    addr_det   = CompromisedAddressDetector()
    anom_det   = AnomalyDetector()
    mitm_det   = MITMDetector()
    replay_det = ReplayDetector()

    # Run all detectors in parallel
    results = await asyncio.gather(
        addr_det.score(to),
        anom_det.score(sender, to, amount_wei),
        mitm_det.score(sender, to, contacts),
        replay_det.score(sender, nonce, payload_hash, chain_id),
        return_exceptions=True,
    )

    detector_names = ["compromised_address", "anomaly", "mitm_spoofing", "replay"]
    detector_results = {}

    for name, result in zip(detector_names, results):
        if isinstance(result, Exception):
            log.error(f"Detector {name} failed: {result}")
            detector_results[name] = {"score": 0, "flags": [f"Detector error: {str(result)}"]}
        else:
            detector_results[name] = result

    # Weighted score
    final_score = round(sum(
        detector_results[name]["score"] * weight
        for name, weight in WEIGHTS.items()
    ), 1)

    return {
        "threat_score": final_score,
        "blocked":      final_score >= THRESHOLD_BLOCK,
        "warning":      final_score >= THRESHOLD_WARN,
        "verdict":      (
            "BLOCKED" if final_score >= THRESHOLD_BLOCK else
            "WARNING" if final_score >= THRESHOLD_WARN  else
            "SAFE"
        ),
        "detectors":    detector_results,
        "weights":      WEIGHTS,
    }
