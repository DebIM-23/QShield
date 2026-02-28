import { useState } from "react";
import { Zap, AlertTriangle, CheckCircle, Shield, ArrowRight, Loader } from "lucide-react";
import { StatCard, SectionHeader, ThreatBadge, Input, Button, ScoreRing, Callout } from "../components/UI";
import { api } from "../api/client";

const STEPS = ["Fill Transfer", "Analyze", "Sign & Send", "Complete"];

export default function Transfer() {
  const [to,       setTo]       = useState("");
  const [amount,   setAmount]   = useState("");
  const [step,     setStep]     = useState(0);
  const [analysis, setAnalysis] = useState(null);
  const [loading,  setLoading]  = useState(false);
  const [txHash,   setTxHash]   = useState(null);
  const [error,    setError]    = useState(null);

  const handleAnalyze = async () => {
    if (!to || !amount) return;
    setLoading(true); setError(null);
    try {
      const result = await api.analyze({
        sender:       "0x0000000000000000000000000000000000000001",
        to,
        amount_wei:   Math.floor(parseFloat(amount) * 1e18),
        nonce:        0,
        payload_hash: "0x" + "0".repeat(64),
        chain_id:     11155111,
      });
      setAnalysis(result);
      setStep(1);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSign = async () => {
    setLoading(true); setError(null);
    try {
      // In production: MetaMask signs eth_sig, backend signs pqc_sig
      await new Promise(r => setTimeout(r, 1500)); // simulate signing
      setTxHash("0x" + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join(""));
      setStep(3);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => { setTo(""); setAmount(""); setStep(0); setAnalysis(null); setTxHash(null); setError(null); };

  return (
    <div className="fadein">
      <h1 className="mono" style={{ fontSize: 22, fontWeight: 700, marginBottom: 6, color: "var(--text)" }}>
        PQC Transfer
      </h1>
      <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 28 }}>
        Every transfer is analyzed + signed with hybrid ECDSA + Dilithium3
      </p>

      {/* Step indicator */}
      <div style={{ display: "flex", gap: 0, marginBottom: 32, alignItems: "center" }}>
        {STEPS.map((s, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center" }}>
            <div style={{
              display: "flex", alignItems: "center", gap: 7,
              padding: "7px 14px", borderRadius: 20,
              background: step === i ? "rgba(0,212,180,0.15)" : step > i ? "rgba(0,212,180,0.05)" : "transparent",
              border: `1px solid ${step >= i ? "rgba(0,212,180,0.4)" : "var(--border)"}`,
            }}>
              <span className="mono" style={{ fontSize: 11,
                color: step >= i ? "var(--teal)" : "var(--muted)" }}>
                {step > i ? "✓" : i + 1}
              </span>
              <span style={{ fontSize: 11, color: step >= i ? "var(--teal)" : "var(--muted)" }}>{s}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div style={{ width: 24, height: 1, background: step > i ? "var(--teal)" : "var(--border)", margin: "0 4px" }} />
            )}
          </div>
        ))}
      </div>

      <div className="grid-2">
        {/* Left — form */}
        <div className="card">
          <SectionHeader title="TRANSFER DETAILS" icon={Zap} color="var(--teal)" />

          {step === 0 && (
            <>
              <Input label="RECIPIENT ADDRESS" placeholder="0x..." value={to} onChange={setTo} />
              <Input label="AMOUNT (ETH)" placeholder="0.01" value={amount} onChange={setAmount} type="number" />
              <Callout color="#6C63FF">
                <Shield size={13} style={{ display: "inline", marginRight: 6 }} />
                Transfer will be analyzed for threats before signing. Both ECDSA + Dilithium3 signatures required.
              </Callout>
              {error && <p style={{ color: "var(--red)", fontSize: 12, marginBottom: 12 }}>{error}</p>}
              <Button onClick={handleAnalyze} disabled={loading || !to || !amount}>
                {loading ? "Analyzing..." : "→ Analyze Transfer"}
              </Button>
            </>
          )}

          {step === 1 && analysis && (
            <>
              <div style={{ marginBottom: 20 }}>
                <p style={{ color: "var(--muted)", fontSize: 12, marginBottom: 4 }}>RECIPIENT</p>
                <p className="mono" style={{ fontSize: 12, color: "var(--text)", wordBreak: "break-all" }}>{to}</p>
              </div>
              <div style={{ marginBottom: 20 }}>
                <p style={{ color: "var(--muted)", fontSize: 12, marginBottom: 4 }}>AMOUNT</p>
                <p className="mono" style={{ fontSize: 18, color: "var(--text)", fontWeight: 700 }}>{amount} ETH</p>
              </div>
              {analysis.blocked ? (
                <Callout color="var(--red)" bg="rgba(255,107,107,0.08)">
                  <AlertTriangle size={14} style={{ display: "inline", marginRight: 6 }} />
                  Transfer BLOCKED — threat score {analysis.threat_score}/100 exceeds threshold.
                </Callout>
              ) : (
                <Callout color="var(--teal)">
                  <CheckCircle size={14} style={{ display: "inline", marginRight: 6 }} />
                  Analysis passed. Ready to sign with hybrid PQC.
                </Callout>
              )}
              <div style={{ display: "flex", gap: 10 }}>
                <Button onClick={reset} variant="secondary" color="var(--muted)">← Back</Button>
                {!analysis.blocked && (
                  <Button onClick={() => { setStep(2); handleSign(); }} disabled={loading}>
                    {loading ? "Signing..." : "Sign & Send →"}
                  </Button>
                )}
              </div>
            </>
          )}

          {(step === 2 || (step === 1 && loading)) && (
            <div style={{ textAlign: "center", padding: "32px 0" }}>
              <Loader size={32} color="var(--teal)" style={{ animation: "spin 1s linear infinite", marginBottom: 16 }} />
              <p className="mono" style={{ color: "var(--muted)", fontSize: 12 }}>
                {loading ? "Signing with ECDSA + Dilithium3..." : "Submitting to Ethereum..."}
              </p>
            </div>
          )}

          {step === 3 && txHash && (
            <>
              <div style={{ textAlign: "center", padding: "16px 0", marginBottom: 16 }}>
                <CheckCircle size={40} color="var(--teal)" style={{ marginBottom: 12 }} />
                <p className="mono" style={{ color: "var(--teal)", fontSize: 14, fontWeight: 700 }}>Transfer Complete</p>
              </div>
              <p style={{ color: "var(--muted)", fontSize: 11, marginBottom: 4 }}>TX HASH</p>
              <p className="mono" style={{ fontSize: 11, color: "var(--text)", wordBreak: "break-all", marginBottom: 16 }}>{txHash}</p>
              <p style={{ color: "var(--muted)", fontSize: 12, marginBottom: 16 }}>
                Transfer will be included in the next Algorand notarization batch.
              </p>
              <Button onClick={reset}>New Transfer</Button>
            </>
          )}
        </div>

        {/* Right — analysis results */}
        <div>
          {analysis ? (
            <div className="card fadein">
              <SectionHeader title="THREAT ANALYSIS" icon={AlertTriangle} color="var(--yellow)" />
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 20 }}>
                <ScoreRing score={Math.round(analysis.threat_score)} size={110} />
              </div>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 20 }}>
                <ThreatBadge score={Math.round(analysis.threat_score)} />
              </div>
              {Object.entries(analysis.detectors || {}).map(([name, det]) => (
                <div key={name} style={{ marginBottom: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <span style={{ fontSize: 11, color: "var(--muted)", textTransform: "uppercase", letterSpacing: 1 }}>
                      {name.replace(/_/g, " ")}
                    </span>
                    <span className="mono" style={{ fontSize: 11,
                      color: det.score < 30 ? "var(--teal)" : det.score < 60 ? "var(--yellow)" : "var(--red)" }}>
                      {det.score}/100
                    </span>
                  </div>
                  <div style={{ height: 4, background: "rgba(255,255,255,0.06)", borderRadius: 2 }}>
                    <div style={{
                      height: "100%", width: `${det.score}%`, borderRadius: 2,
                      background: det.score < 30 ? "var(--teal)" : det.score < 60 ? "var(--yellow)" : "var(--red)",
                      transition: "width 0.8s ease",
                    }} />
                  </div>
                  {det.flags?.map((f, i) => (
                    <p key={i} style={{ fontSize: 10, color: "var(--red)", marginTop: 3 }}>⚠ {f}</p>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <div className="card" style={{ display: "flex", alignItems: "center", justifyContent: "center",
              minHeight: 300, color: "var(--muted)", flexDirection: "column", gap: 12 }}>
              <Shield size={32} color="rgba(0,212,180,0.3)" />
              <p className="mono" style={{ fontSize: 11 }}>Analysis results appear here</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
