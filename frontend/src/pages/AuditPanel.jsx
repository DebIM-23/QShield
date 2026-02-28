// AuditPanel.jsx
import { useState } from "react";
import { Search, CheckCircle, XCircle, Database, Globe } from "lucide-react";
import { SectionHeader, Input, Button, Callout } from "../components/UI";
import { api } from "../api/client";

export function AuditPanel() {
  const [txHash,  setTxHash]  = useState("");
  const [result,  setResult]  = useState(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  const verify = async () => {
    if (!txHash) return;
    setLoading(true); setError(null); setResult(null);
    try {
      const r = await api.verifyTx(txHash);
      setResult(r);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fadein">
      <h1 className="mono" style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>Algorand Audit Proof</h1>
      <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 28 }}>
        Verify any transfer is included in an Algorand-anchored Merkle batch
      </p>

      <div className="card" style={{ maxWidth: 700, marginBottom: 24 }}>
        <SectionHeader title="VERIFY TRANSFER" icon={Search} color="var(--teal)" />
        <Callout color="var(--purple)">
          Enter any transaction hash from PQCWallet. The backend will retrieve its
          Merkle inclusion proof and verify it against the root stored on Algorand testnet.
        </Callout>
        <Input label="TRANSACTION HASH" placeholder="0x..." value={txHash} onChange={setTxHash} />
        <Button onClick={verify} disabled={loading || !txHash}>
          {loading ? "Verifying..." : "Verify on Algorand →"}
        </Button>
        {error && <p style={{ color: "var(--red)", fontSize: 12, marginTop: 12 }}>Error: {error}</p>}
      </div>

      {result && (
        <div className="card fadein" style={{ maxWidth: 700 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
            {result.verified
              ? <CheckCircle size={28} color="var(--teal)" />
              : <XCircle    size={28} color="var(--red)"  />}
            <div>
              <h2 className="mono" style={{ fontSize: 16, fontWeight: 700,
                color: result.verified ? "var(--teal)" : "var(--red)" }}>
                {result.verified ? "✓ Transfer Verified" : "✗ Verification Failed"}
              </h2>
              <p style={{ fontSize: 12, color: "var(--muted)" }}>
                {result.verified
                  ? "This transfer is provably included in an Algorand-anchored batch."
                  : "Could not verify this transfer against Algorand state."}
              </p>
            </div>
          </div>
          {[
            ["Batch ID",         `#${result.batch_id}`],
            ["Algorand Root",    result.algo_root?.slice(0, 32) + "..."],
            ["Proof Depth",      `${result.merkle_proof_depth} nodes`],
            ["Threat Score",     `${result.threat_score}/100`],
            ["Block Number",     result.block_number],
          ].map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between",
              padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
              <span style={{ fontSize: 12, color: "var(--muted)" }}>{k}</span>
              <span className="mono" style={{ fontSize: 11, color: "var(--text)" }}>{v}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default AuditPanel;
