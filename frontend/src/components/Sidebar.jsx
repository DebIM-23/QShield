import { Shield, Zap, Key, Search, Bell, Activity } from "lucide-react";

const NAV = [
  { id: "dashboard", label: "Dashboard",    icon: Activity },
  { id: "transfer",  label: "Transfer",     icon: Zap },
  { id: "keys",      label: "PQC Keys",     icon: Key },
  { id: "audit",     label: "Audit Proof",  icon: Search },
  { id: "alerts",    label: "Alerts",       icon: Bell },
];

export default function Sidebar({ current, navigate }) {
  return (
    <nav style={{
      position: "fixed", left: 0, top: 0, bottom: 0, width: "var(--sidebar-w)",
      background: "rgba(7,11,20,0.98)", borderRight: "1px solid var(--border)",
      display: "flex", flexDirection: "column", padding: "24px 12px",
      backdropFilter: "blur(10px)", zIndex: 100,
    }}>
      {/* Logo */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 8px 28px" }}>
        <div style={{ background: "linear-gradient(135deg,#00D4B4,#6C63FF)", borderRadius: 9, padding: 8 }}>
          <Shield size={18} color="#fff" />
        </div>
        <div>
          <p className="mono" style={{ fontSize: 13, fontWeight: 700, color: "var(--text)", letterSpacing: 2 }}>
            QUANTUM<span style={{ color: "var(--teal)" }}>SHIELD</span>
          </p>
          <p className="mono" style={{ fontSize: 9, color: "var(--muted)", letterSpacing: 1 }}>v2 · SEPOLIA</p>
        </div>
      </div>

      {/* Nav items */}
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {NAV.map(({ id, label, icon: Icon }) => {
          const active = current === id;
          return (
            <button key={id} onClick={() => navigate(id)} style={{
              display: "flex", alignItems: "center", gap: 10,
              padding: "10px 12px", borderRadius: 9, border: "none", cursor: "pointer",
              background: active ? "rgba(0,212,180,0.12)" : "transparent",
              color: active ? "var(--teal)" : "var(--muted)",
              fontSize: 13, fontFamily: "'Inter', sans-serif",
              borderLeft: active ? "2px solid var(--teal)" : "2px solid transparent",
              transition: "all 0.15s", textAlign: "left",
            }}>
              <Icon size={16} />
              {label}
            </button>
          );
        })}
      </div>

      {/* Bottom status */}
      <div style={{ marginTop: "auto", padding: "16px 8px",
        borderTop: "1px solid var(--border)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 8 }}>
          <div style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--teal)",
            boxShadow: "0 0 6px var(--teal)", animation: "pulse 2s infinite" }} />
          <span className="mono" style={{ fontSize: 10, color: "var(--teal)" }}>ETH SEPOLIA</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <div style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--purple)",
            boxShadow: "0 0 6px var(--purple)", animation: "pulse 2s infinite" }} />
          <span className="mono" style={{ fontSize: 10, color: "var(--purple)" }}>ALGO TESTNET</span>
        </div>
      </div>
    </nav>
  );
}
