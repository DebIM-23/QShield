"""
tests/test_analysis_engine.py
Run: pytest tests/test_analysis_engine.py -v
"""
import pytest, asyncio, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))


@pytest.mark.asyncio
async def test_replay_detector_clean():
    from analysis.replay_detector import ReplayDetector
    det    = ReplayDetector()
    result = await det.score("0x" + "1" * 40, 0, "0x" + "a" * 64, 11155111)
    assert "score"  in result
    assert "flags"  in result
    assert result["score"] >= 0


@pytest.mark.asyncio
async def test_replay_detector_duplicate():
    from analysis.replay_detector import ReplayDetector, _seen_payloads
    _seen_payloads.clear()
    det  = ReplayDetector()
    hash = "0x" + "b" * 64
    await det.score("0x" + "1" * 40, 5, hash, 11155111)
    # Second call with same hash should flag replay
    result = await det.score("0x" + "1" * 40, 5, hash, 11155111)
    assert result["score"] >= 100
    assert any("replay" in f.lower() for f in result["flags"])


@pytest.mark.asyncio
async def test_mitm_detector_clean():
    from analysis.mitm_detector import MITMDetector
    det    = MITMDetector()
    result = await det.score("0x" + "1" * 40, "0x" + "2" * 40, [])
    assert result["score"] == 0


@pytest.mark.asyncio
async def test_mitm_detector_lookalike():
    from analysis.mitm_detector import MITMDetector
    det     = MITMDetector()
    contact = "0xABCDEFabcdef1234567890abcdef1234567890AB"
    # Slightly modified address (one char changed)
    lookalike = "0xABCDEFabcdef1234567890abcdef1234567890AC"
    result  = await det.score("0x" + "1" * 40, lookalike, [contact])
    assert result["score"] > 0
