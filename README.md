# QuantumShield Wallet v2
**Quantum-Resistant Ethereum Wallet with Algorand Notarization**

Hybrid ECDSA + Dilithium3 signing · 4-detector Crypto Analysis Engine · Algorand batch anchoring

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  React Frontend (Vite + Recharts + Lucide)                      │
│  Dashboard · Transfer · PQC Keys · Audit Panel · Alerts         │
└─────────────────────────┬───────────────────────────────────────┘
                          │ REST API
┌─────────────────────────▼───────────────────────────────────────┐
│  Python Backend (FastAPI)                                       │
│  /sign  /analyze  /verify  /keys  /batches                      │
│  ├── hybrid_signer.py    (ECDSA + Dilithium3)                   │
│  ├── pqc_keygen.py       (key gen + encryption)                 │
│  └── analysis/           (4 threat detectors)                   │
└──────────┬──────────────────────────┬───────────────────────────┘
           │ web3.py                  │ Merkle proofs
┌──────────▼──────────┐  ┌───────────▼───────────────────────────┐
│  Ethereum Sepolia   │  │  Bridge (Python oracle)               │
│  PQCWallet.sol      │  │  batch_collector.py                   │
│  DilithiumVerifier  │  │  merkle_builder.py                    │
│  NotarizationEmitter│  │  algorand_relay.py                    │
└─────────────────────┘  └────────────┬──────────────────────────┘
                                      │ py-algorand-sdk
                         ┌────────────▼──────────────────────────┐
                         │  Algorand Testnet                     │
                         │  NotarizationRegistry (PyTeal ARC-4)  │
                         │  Stores Merkle roots permanently      │
                         └───────────────────────────────────────┘
```

---

## Quick Start

### 1. Clone and configure
```bash
git clone <repo> && cd quantumshield
cp .env.example .env
# Fill in your keys in .env
```

### 2. Install dependencies
```bash
# Solidity contracts
npm install

# Python
pip install -r requirements.txt --break-system-packages
```

### 3. Deploy Ethereum contracts (Sepolia)
```bash
npx hardhat run scripts/deploy.js --network sepolia
# Addresses auto-written to .env
```

### 4. Compile + deploy Algorand contract (Testnet)
```bash
python algorand/notarization_registry.py   # compile TEAL
python algorand/deploy_registry.py          # deploy to testnet
# App ID auto-written to .env
```

### 5. Start the bridge oracle
```bash
python bridge/start_oracle.py
```

### 6. Start the backend API
```bash
cd backend && uvicorn main:app --reload --port 8000
```

### 7. Start the frontend
```bash
cd frontend && npm install && npm run dev
# Open http://localhost:3000
```

---

## PQC Algorithm Summary

| Algorithm    | Type      | Problem     | Shor-Resistant | NIST Level |
|--------------|-----------|-------------|----------------|------------|
| Dilithium3   | Signature | MLWE        | ✅ Yes         | 3 (128-bit PQ) |
| ECDSA secp256k1 | Signature | ECDLP    | ❌ No          | N/A (broken) |

---

## Running Tests
```bash
# Python tests
pytest tests/ -v

# Hardhat contract tests
npx hardhat test
```

---

## Hardware Requirements (RTX 3050 PC)
- RAM:  ~450 MB total (all processes combined)
- CPU:  ~7% idle, ~42% peak (during batch processing)
- GPU:  None required
- Disk: ~100 MB + SQLite batch DB

---

## File Structure
```
quantumshield/
├── contracts/                  Solidity smart contracts
│   ├── PQCWallet.sol
│   ├── DilithiumVerifier.sol
│   ├── NotarizationEmitter.sol
│   └── interfaces/
├── algorand/                   Algorand PyTeal contract
│   ├── notarization_registry.py
│   ├── deploy_registry.py
│   └── artifacts/              (generated TEAL)
├── bridge/                     Python oracle pipeline
│   ├── batch_collector.py
│   ├── merkle_builder.py
│   ├── algorand_relay.py
│   └── start_oracle.py
├── backend/                    FastAPI backend
│   ├── main.py
│   ├── pqc_keygen.py
│   ├── hybrid_signer.py
│   ├── routes/
│   └── analysis/
├── frontend/                   React web app
│   └── src/
│       ├── pages/
│       ├── components/
│       └── api/
├── scripts/deploy.js           Hardhat deploy
├── tests/                      Python tests
├── .env.example
├── requirements.txt
└── README.md
```

---

## Security Notes
- Private keys never leave the client in production — use liboqs-wasm build
- DilithiumVerifier uses trusted-backend attestation pattern during dev
- For mainnet: replace with ZK-SNARK proof of valid Dilithium3 signature
- Oracle relay uses Algonode free public API — no local Algorand node needed
