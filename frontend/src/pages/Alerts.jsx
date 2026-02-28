import { useState, useEffect } from "react";
import { Bell, AlertTriangle, Shield, Clock } from "lucide-react";
import { SectionHeader, ThreatBadge } from "../components/UI";

const MOCK_ALERTS = [
  { id: 1, type: "blocked",  msg: "Transfer to 0x4f2b...a12e blocked — threat score 91",  time: "2m ago",  score: 91 },
  { id: 2, type: "warning",  msg: "Anomalous amount detected: 12.5 ETH (z-score 4.2)",     time: "18m ago", score: 58 },
  { id: 3, type: "info",     msg: "Batch #1043 anchored to Algorand round #32091247",       time: "24m ago", score: 0  },
  { id: 4, type: "blocked",  msg: "Replay attack detected — duplicate payload hash",        time: "1h ago",  score: 100 },
  { id: 5, type: "warning",  msg: "Look-alike address detected vs saved contact",           time: "2h ago",  score: 62 },
  { id: 6, type: "info",     msg: "Batch #1042 anchored to Algorand round #32089103",       time: "3h ago",  score: 0  },
  { id: 7, type: "info",     msg: "PQC key registered for 0x8cD4...2A1f",                  time: "5h ago",  score: 0  },
  { id: 8, type: "warning",  msg: "Forta alert: 2 critical flags on recipient 0x9f3e...44", time: "6h ago",  score: 45 },
];

const COLORS = { blocked: "var(--red)", warning: "var(--yellow)", info: "var(--teal)" };
const ICONS  = { blocked: AlertTriangle, warning: AlertTriangle, info: Shield };

export default function Alerts() {
  const [filter, setFilter] = useState("all");
  const alerts = filter === "all" ? MOCK_ALERTS : MOCK_ALERTS.filter(a => a.type === filter);

  return (
    <div className="fadein">
      <h1 className="mono" style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>Alert Center</h1>
      <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 28 }}>
        Blocked transfers, threat warnings, and Algorand anchor events
      </p>

      {/* Filter tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        {["all", "blocked", "warning", "info"].map(f => (
          <button key={f} onClick={() => setFilter(f)} style={{
            padding: "6px 16px", borderRadius: 20, border: "1px solid",
            borderColor: filter === f ? "var(--teal)" : "var(--border)",
            background: filter === f ? "rgba(0,212,180,0.12)" : "transparent",
            color: filter === f ? "var(--teal)" : "var(--muted)",
            cursor: "pointer", fontSize: 11, fontFamily: "Space Mono",
            textTransform: "uppercase", letterSpacing: 1,
          }}>{f}</button>
        ))}
      </div>

      <div className="card">
        <SectionHeader title="RECENT ALERTS" icon={Bell} color="var(--yellow)" />
        {alerts.map((alert, i) => {
          const Icon  = ICONS[alert.type];
          const color = COLORS[alert.type];
          return (
            <div key={alert.id} style={{
              display: "flex", alignItems: "flex-start", gap: 14,
              padding: "14px 0", borderBottom: i < alerts.length - 1 ? "1px solid var(--border)" : "none",
              animation: "fadein 0.3s ease",
            }}>
              <div style={{ background: `${color}18`, borderRadius: 8, padding: 8, marginTop: 2, flexShrink: 0 }}>
                <Icon size={14} color={color} />
              </div>
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: 13, color: "var(--text)", marginBottom: 4 }}>{alert.msg}</p>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "var(--muted)" }}>
                    <Clock size={10} /> {alert.time}
                  </span>
                  {alert.score > 0 && <ThreatBadge score={alert.score} />}
                  <span style={{
                    fontSize: 10, fontFamily: "Space Mono", letterSpacing: 1,
                    color, background: `${color}12`, border: `1px solid ${color}30`,
                    borderRadius: 4, padding: "1px 7px", textTransform: "uppercase",
                  }}>{alert.type}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
