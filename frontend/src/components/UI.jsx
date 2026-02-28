// Shared reusable components

export function StatCard({ icon: Icon, label, value, sub, delta, color = "#00D4B4" }) {
  return (
    <div className="card" style={{ position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", top: 0, right: 0, width: 70, height: 70,
        background: `radial-gradient(circle at top right, ${color}18, transparent 70%)` }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <p className="mono" style={{ color: "var(--muted)", fontSize: 10, letterSpacing: 1, marginBottom: 8 }}>{label}</p>
          <p className="mono" style={{ color: "var(--text)", fontSize: 24, fontWeight: 700, lineHeight: 1 }}>{value}</p>
          {sub && <p className="mono" style={{ color: "var(--muted)", fontSize: 10, marginTop: 6 }}>{sub}</p>}
          {delta !== undefined && (
            <p className="mono" style={{ fontSize: 10, marginTop: 6,
              color: delta >= 0 ? "#00D4B4" : "#FF6B6B" }}>
              {delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}% vs last hour
            </p>
          )}
        </div>
        <div style={{ background: `${color}18`, borderRadius: 9, padding: 9 }}>
          <Icon size={18} color={color} />
        </div>
      </div>
    </div>
  );
}

export function SectionHeader({ title, sub, icon: Icon, color = "#00D4B4" }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
      <div style={{ background: `${color}18`, borderRadius: 8, padding: 7 }}>
        <Icon size={15} color={color} />
      </div>
      <div>
        <h3 className="mono" style={{ color: "var(--text)", fontSize: 13, fontWeight: 700, margin: 0, letterSpacing: 1 }}>{title}</h3>
        {sub && <p className="mono" style={{ color: "var(--muted)", fontSize: 10, margin: 0 }}>{sub}</p>}
      </div>
    </div>
  );
}

export function ThreatBadge({ score }) {
  const level = score < 30 ? "LOW" : score < 60 ? "MEDIUM" : "HIGH";
  const color = score < 30 ? "#00D4B4" : score < 60 ? "#FFD93D" : "#FF6B6B";
  return (
    <span className="mono" style={{
      background: `${color}18`, color, border: `1px solid ${color}40`,
      borderRadius: 4, padding: "2px 8px", fontSize: 10, fontWeight: 700, letterSpacing: 1,
    }}>{level}</span>
  );
}

export function Callout({ children, color = "#00D4B4", bg }) {
  return (
    <div style={{
      background: bg || `${color}10`, border: `1px solid ${color}30`,
      borderLeft: `3px solid ${color}`, borderRadius: 8,
      padding: "12px 16px", marginBottom: 16,
      color: "var(--text)", fontSize: 13, lineHeight: 1.6,
    }}>{children}</div>
  );
}

export function Input({ label, placeholder, value, onChange, type = "text" }) {
  return (
    <div style={{ marginBottom: 16 }}>
      {label && <label className="mono" style={{ display: "block", color: "var(--muted)", fontSize: 10, letterSpacing: 1, marginBottom: 6 }}>{label}</label>}
      <input
        type={type} value={value} onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          width: "100%", background: "rgba(255,255,255,0.04)",
          border: "1px solid var(--border)", borderRadius: 8,
          padding: "10px 14px", color: "var(--text)", fontSize: 13,
          fontFamily: "'Space Mono', monospace", outline: "none",
          transition: "border-color 0.2s",
        }}
        onFocus={e => e.target.style.borderColor = "rgba(0,212,180,0.5)"}
        onBlur={e  => e.target.style.borderColor = "var(--border)"}
      />
    </div>
  );
}

export function Button({ children, onClick, disabled, color = "#00D4B4", variant = "primary", style: extraStyle }) {
  const isPrimary = variant === "primary";
  return (
    <button onClick={onClick} disabled={disabled} style={{
      background:   isPrimary ? `${color}20` : "transparent",
      border:       `1px solid ${disabled ? "var(--border)" : color + "60"}`,
      color:        disabled ? "var(--muted)" : color,
      borderRadius: 9, padding: "10px 20px", cursor: disabled ? "not-allowed" : "pointer",
      fontFamily:   "'Space Mono', monospace", fontSize: 12, letterSpacing: 1,
      transition:   "all 0.2s", opacity: disabled ? 0.5 : 1,
      ...extraStyle,
    }}>{children}</button>
  );
}

export function ScoreRing({ score, size = 80 }) {
  const r    = (size - 10) / 2;
  const circ = 2 * Math.PI * r;
  const fill = circ - (score / 100) * circ;
  const color= score < 30 ? "#00D4B4" : score < 60 ? "#FFD93D" : "#FF6B6B";
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={8} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={8}
          strokeDasharray={circ} strokeDashoffset={fill}
          style={{ transition: "all 0.8s ease" }} strokeLinecap="round" />
      </svg>
      <div style={{ marginTop: -size * 0.56, textAlign: "center" }}>
        <p className="mono" style={{ fontSize: size * 0.22, fontWeight: 700, color, lineHeight: 1 }}>{score}</p>
      </div>
    </div>
  );
}
