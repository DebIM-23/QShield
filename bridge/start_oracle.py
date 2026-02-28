"""
start_oracle.py — launches the bridge as a single process with thread-based workers.
Lightweight: runs comfortably on RTX 3050 / 8GB RAM dev machine.

Usage:
    cd quantumshield
    python bridge/start_oracle.py
"""
import threading, logging, os, sys

sys.path.insert(0, os.path.dirname(__file__))
logging.basicConfig(
    level   = logging.INFO,
    format  = "%(asctime)s [%(name)s] %(levelname)s — %(message)s",
    datefmt = "%H:%M:%S",
)

def run_collector():
    from batch_collector import BatchCollector
    BatchCollector().run()

if __name__ == "__main__":
    print("""
╔══════════════════════════════════════════╗
║   QuantumShield Bridge Oracle v2         ║
║   Ethereum Sepolia → Algorand Testnet    ║
╚══════════════════════════════════════════╝
""")
    t = threading.Thread(target=run_collector, daemon=True, name="BatchCollector")
    t.start()
    print("[start_oracle] BatchCollector running. Press Ctrl+C to stop.\n")
    try:
        t.join()
    except KeyboardInterrupt:
        print("\n[start_oracle] Shutting down.")
