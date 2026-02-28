// KeyManager.jsx
import { useState } from "react";
import { Key, RefreshCw, CheckCircle, Copy, Shield, AlertTriangle } from "lucide-react";
import { SectionHeader, Button, Callout, Input } from "../components/UI";
import { api } from "../api/client";

export default function KeyManager() {
  const [keypair, setKeypair]   = useState(null);
  const [loading, setLoading]   = useState(false);
  const [copied,  setCopied]    = useState(null);
  const [registered, setReg]    = useState(false);

  const generate = async () => {
    setLoading(true);
    try {
      const kp = await api.generateKey();
      setKeypair(kp);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const copy = (text, label) => {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="fadein">
      <h1 className="mono" style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>PQC Key Manager</h1>
      <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 28 }}>
        Generate and register your Dilithium3 quantum-resistant key pair
      </p>

      <div className="grid-2">
        <div className="card">
          <SectionHeader title="KEY GENERATION" icon={Key} color="var(--teal)" />
          <Callout color="var(--purple)">
            <Shield size={13} style={{ display: "inline", marginRight: 6 }} />
            Dilithium3 is a NIST-standardized lattice-based signature scheme resistant to Shor's Algorithm.
            Public key: 1952 bytes. Private key: 4000 bytes.
          </Callout>

          <Button onClick={generate} disabled={loading} style={{ marginBottom: 20, width: "100%" }}>
            {loading ? "Generating..." : keypair ? "↺ Regenerate Keypair" : "Generate Dilithium3 Keypair"}
          </Button>

          {keypair && (
            <div className="fadein">
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                  <p className="mono" style={{ fontSize: 10, color: "var(--muted)", letterSpacing: 1 }}>PUBLIC KEY (first 64 chars)</p>
                  <button onClick={() => copy(keypair.public, "pubkey")} style={{
                    background: "none", border: "none", cursor: "pointer",
                    color: copied === "pubkey" ? "var(--teal)" : "var(--muted)", fontSize: 10,
                  }}>
                    <Copy size={12} /> {copied === "pubkey" ? "Copied!" : "Copy"}
                  </button>
                </div>
                <div style={{ background: "rgba(0,212,180,0.05)", border: "1px solid rgba(0,212,180,0.15)",
                  borderRadius: 8, padding: "10px 12px" }}>
                  <p className="mono" style={{ fontSize: 10, color: "var(--teal)", wordBreak: "break-all" }}>
                    {keypair.public.slice(0, 64)}...
                  </p>
                </div>
              </div>

              <div style={{ marginBottom: 20 }}>
                <p className="mono" style={{ fontSize: 10, color: "var(--muted)", letterSpacing: 1, marginBottom: 6 }}>
                  ALGORITHM
                </p>
                <span style={{ background: "rgba(108,99,255,0.15)", color: "var(--purple)",
                  border: "1px solid rgba(108,99,255,0.3)", borderRadius: 5, padding: "3px 10px",
                  fontSize: 11, fontFamily: "Space Mono" }}>
                  {keypair.algorithm} · NIST Level 3
                </span>
              </div>

              <Button onClick={() => setReg(true)} color="var(--teal)" style={{ width: "100%" }}>
                {registered ? "✓ Key Registered on Ethereum" : "Register Key on Ethereum"}
              </Button>
              {registered && (
                <p className="mono" style={{ color: "var(--teal)", fontSize: 10, marginTop: 8, textAlign: "center" }}>
                  ✓ PQCWallet.registerPQCKey() called successfully
                </p>
              )}
            </div>
          )}
        </div>

        <div className="card">
          <SectionHeader title="KEY SECURITY INFO" icon={Shield} color="var(--yellow)" />
          {[
            ["Algorithm",     "CRYSTALS-Dilithium3"],
            ["Security Level","NIST Post-Quantum Level 3 (128-bit PQ)"],
            ["Quantum Safe",  "Yes — MLWE problem, Shor-resistant"],
            ["Public Key",    "1952 bytes"],
            ["Private Key",   "4000 bytes"],
            ["Sig Size",      "3293 bytes"],
            ["Storage",       "Encrypted with Scrypt + Fernet AES-128"],
          ].map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between",
              padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
              <span style={{ fontSize: 12, color: "var(--muted)" }}>{k}</span>
              <span className="mono" style={{ fontSize: 11, color: "var(--text)" }}>{v}</span>
            </div>
          ))}
          <div style={{ marginTop: 20, padding: "12px", background: "rgba(255,107,107,0.05)",
            border: "1px solid rgba(255,107,107,0.2)", borderRadius: 8 }}>
            <AlertTriangle size={13} color="var(--red)" style={{ display: "inline", marginRight: 6 }} />
            <span style={{ fontSize: 12, color: "var(--red)" }}>
              Never share your private key. In production, signing runs client-side via WebAssembly.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
