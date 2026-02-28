import { useState, useEffect, useRef } from "react";
import { LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Shield, Zap, AlertTriangle, CheckCircle, Activity, Lock, Globe, Database, ArrowUpRight, ArrowDownRight, Eye, RefreshCw, Clock, Cpu } from "lucide-react";

// ── Simulated live data generators ───────────────────────────────────────────
const randomBetween = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const randomFloat   = (a, b) => parseFloat((Math.random() * (b - a) + a).toFixed(1));

function generateTransferHistory() {
  const now = Date.now();
  return Array.from({ length: 24 }, (_, i) => ({
    time:       new Date(now - (23 - i) * 3600000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    transfers:  randomBetween(4, 38),
    blocked:    randomBetween(0, 6),
    threatAvg:  randomBetween(12, 65),
  }));
}

function generateBatchHistory() {
  return Array.from({ length: 12 }, (_, i) => ({
    batch:      `#${1042 - (11 - i)}`,
    size:       randomBetween(20, 80),
    algoRound:  randomBetween(32000000, 32100000),
    status:     Math.random() > 0.1 ? "anchored" : "pending",
    latency:    randomBetween(4, 18),
  }));
}

function generateDetectorScores() {
  return [
    { name: "Compromised\nAddress", score: randomBetween(5, 40), weight: 35, color: "#00D4B4" },
    { name: "Anomaly\nPattern",     score: randomBetween(8, 55), weight: 25, color: "#6C63FF" },
    { name: "MITM\nSpoofing",       score: randomBetween(3, 30), weight: 25, color: "#FF6B6B" },
    { name: "Replay\nAttack",       score: randomBetween(0, 20), weight: 15, color: "#FFD93D" },
  ];
}

function generateRecentTxns() {
  const addresses = [
    "0x1A2b...9F3e", "0x8cD4...2A1f", "0xF33b...7E8a",
    "0x4512...B3c9", "0x9988...1D2e", "0x00aF...CC12",
  ];
  const threats = ["low", "low", "low", "medium", "medium", "high"];
  return Array.from({ length: 8 }, (_, i) => ({
    id:       `0x${Math.random().toString(16).slice(2, 10)}...`,
    from:     addresses[randomBetween(0, 5)],
    to:       addresses[randomBetween(0, 5)],
    amount:   randomFloat(0.01, 12.5),
    threat:   threats[randomBetween(0, 5)],
    score:    randomBetween(5, 85),
    time:     `${randomBetween(1, 59)}s ago`,
    verified: Math.random() > 0.15,
  }));
}

// ── Custom Tooltip ────────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: "rgba(10,15,28,0.95)", border: "1px solid rgba(0,212,180,0.3)",
      borderRadius: 8, padding: "10px 14px", backdropFilter: "blur(10px)",
    }}>
      <p style={{ color: "#00D4B4", fontFamily: "'Space Mono', monospace", fontSize: 11, marginBottom: 6 }}>{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color || "#E0E6F0", fontSize: 12, margin: "2px 0", fontFamily: "'Space Mono', monospace" }}>
          {p.name}: <strong>{p.value}</strong>
        </p>
      ))}
    </div>
  );
};

// ── Threat badge ──────────────────────────────────────────────────────────────
const ThreatBadge = ({ level }) => {
  const cfg = {
    low:    { bg: "rgba(0,212,180,0.15)", color: "#00D4B4", text: "LOW" },
    medium: { bg: "rgba(255,217,61,0.15)", color: "#FFD93D", text: "MED" },
    high:   { bg: "rgba(255,107,107,0.15)", color: "#FF6B6B", text: "HIGH" },
  }[level];
  return (
    <span style={{
      background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.color}40`,
      borderRadius: 4, padding: "2px 7px", fontSize: 10,
      fontFamily: "'Space Mono', monospace", fontWeight: 700, letterSpacing: 1,
    }}>{cfg.text}</span>
  );
};

// ── Animated score ring ───────────────────────────────────────────────────────
const ScoreRing = ({ score, size = 80, label }) => {
  const r = (size - 10) / 2;
  const circ = 2 * Math.PI * r;
  const fill = circ - (score / 100) * circ;
  const color = score < 30 ? "#00D4B4" : score < 60 ? "#FFD93D" : "#FF6B6B";
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={8} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={8}
          strokeDasharray={circ} strokeDashoffset={fill}
          style={{ transition: "stroke-dashoffset 0.8s ease, stroke 0.4s ease" }}
          strokeLinecap="round" />
      </svg>
      <div style={{ marginTop: -size*0.55, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <span style={{ fontFamily: "'Space Mono', monospace", fontSize: size * 0.22, fontWeight: 700, color }}>{score}</span>
      </div>
      {label && <span style={{ fontSize: 10, color: "#8892A4", fontFamily: "'Space Mono', monospace", textAlign: "center", lineHeight: 1.3 }}>{label}</span>}
    </div>
  );
};

// ── Stat card ─────────────────────────────────────────────────────────────────
const StatCard = ({ icon: Icon, label, value, sub, delta, color = "#00D4B4", accent }) => (
  <div style={{
    background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)",
    borderRadius: 12, padding: "18px 20px", position: "relative", overflow: "hidden",
    transition: "border-color 0.2s",
  }}
    onMouseEnter={e => e.currentTarget.style.borderColor = color + "50"}
    onMouseLeave={e => e.currentTarget.style.borderColor = "rgba(255,255,255,0.07)"}
  >
    <div style={{ position: "absolute", top: 0, right: 0, width: 80, height: 80,
      background: `radial-gradient(circle at top right, ${color}15, transparent 70%)` }} />
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
      <div>
        <p style={{ color: "#8892A4", fontSize: 11, fontFamily: "'Space Mono', monospace", letterSpacing: 1, marginBottom: 8 }}>{label}</p>
        <p style={{ color: "#E0E6F0", fontSize: 26, fontWeight: 700, fontFamily: "'Space Mono', monospace", lineHeight: 1 }}>{value}</p>
        {sub && <p style={{ color: "#8892A4", fontSize: 11, marginTop: 6, fontFamily: "'Space Mono', monospace" }}>{sub}</p>}
        {delta !== undefined && (
          <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 8 }}>
            {delta >= 0
              ? <ArrowUpRight size={13} color="#00D4B4" />
              : <ArrowDownRight size={13} color="#FF6B6B" />}
            <span style={{ fontSize: 11, color: delta >= 0 ? "#00D4B4" : "#FF6B6B", fontFamily: "'Space Mono', monospace" }}>
              {Math.abs(delta)}% vs last hour
            </span>
          </div>
        )}
      </div>
      <div style={{ background: `${color}18`, borderRadius: 10, padding: 10 }}>
        <Icon size={20} color={color} />
      </div>
    </div>
  </div>
);

// ── Section header ────────────────────────────────────────────────────────────
const SectionHeader = ({ title, sub, icon: Icon, color = "#00D4B4" }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
    <div style={{ background: `${color}18`, borderRadius: 8, padding: 7 }}>
      <Icon size={16} color={color} />
    </div>
    <div>
      <h3 style={{ color: "#E0E6F0", fontSize: 14, fontWeight: 700, fontFamily: "'Space Mono', monospace", margin: 0 }}>{title}</h3>
      {sub && <p style={{ color: "#8892A4", fontSize: 11, margin: 0, fontFamily: "'Space Mono', monospace" }}>{sub}</p>}
    </div>
  </div>
);

// ══════════════════════════════════════════════════════════════════════════════
// MAIN DASHBOARD
// ══════════════════════════════════════════════════════════════════════════════
export default function QuantumShieldDashboard() {
  const [txHistory,      setTxHistory]      = useState(() => generateTransferHistory());
  const [batchHistory,   setBatchHistory]   = useState(() => generateBatchHistory());
  const [detectors,      setDetectors]      = useState(() => generateDetectorScores());
  const [recentTxns,     setRecentTxns]     = useState(() => generateRecentTxns());
  const [live,           setLive]           = useState(true);
  const [tick,           setTick]           = useState(0);
  const [algoBlock,      setAlgoBlock]      = useState(32087441);
  const [ethBlock,       setEthBlock]       = useState(20941823);
  const [activeTab,      setActiveTab]      = useState("overview");
  const [flashRow,       setFlashRow]       = useState(null);
  const timerRef = useRef(null);

  // Simulated live updates
  useEffect(() => {
    if (!live) return;
    timerRef.current = setInterval(() => {
      setTick(t => t + 1);
      setAlgoBlock(b => b + randomBetween(1, 3));
      setEthBlock(b  => b + randomBetween(0, 1));
      setDetectors(generateDetectorScores());

      // Occasionally add a new txn
      if (Math.random() > 0.4) {
        setRecentTxns(prev => {
          const newTxns = generateRecentTxns();
          const newOne  = newTxns[0];
          setFlashRow(newOne.id);
          setTimeout(() => setFlashRow(null), 800);
          return [newOne, ...prev.slice(0, 7)];
        });
      }

      // Occasionally add a new data point
      if (Math.random() > 0.6) {
        setTxHistory(prev => {
          const last = prev[prev.length - 1];
          return [...prev.slice(1), {
            time:      new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            transfers: randomBetween(4, 38),
            blocked:   randomBetween(0, 5),
            threatAvg: randomBetween(12, 65),
          }];
        });
      }
    }, 2000);
    return () => clearInterval(timerRef.current);
  }, [live]);

  const totalTransfers = txHistory.reduce((a, b) => a + b.transfers, 0);
  const totalBlocked   = txHistory.reduce((a, b) => a + b.blocked, 0);
  const avgThreat      = Math.round(txHistory.reduce((a, b) => a + b.threatAvg, 0) / txHistory.length);
  const anchoredBatches = batchHistory.filter(b => b.status === "anchored").length;

  const ALGO_COLOR = "#00D4B4";
  const ETH_COLOR  = "#6C63FF";
  const WARN_COLOR = "#FFD93D";
  const DANGER_COLOR = "#FF6B6B";

  const tabs = ["overview", "batches", "detectors", "transactions"];

  return (
    <div style={{
      minHeight: "100vh",
      background: "#070B14",
      color: "#E0E6F0",
      fontFamily: "'Space Mono', monospace",
      position: "relative",
      overflow: "hidden",
    }}>
      {/* Background grid */}
      <div style={{
        position: "fixed", inset: 0, zIndex: 0,
        backgroundImage: `
          linear-gradient(rgba(0,212,180,0.03) 1px, transparent 1px),
          linear-gradient(90deg, rgba(0,212,180,0.03) 1px, transparent 1px)
        `,
        backgroundSize: "40px 40px",
        pointerEvents: "none",
      }} />

      {/* Ambient glows */}
      <div style={{ position: "fixed", top: -200, left: -200, width: 600, height: 600,
        background: "radial-gradient(circle, rgba(0,212,180,0.06) 0%, transparent 70%)",
        pointerEvents: "none", zIndex: 0 }} />
      <div style={{ position: "fixed", bottom: -200, right: -200, width: 600, height: 600,
        background: "radial-gradient(circle, rgba(108,99,255,0.06) 0%, transparent 70%)",
        pointerEvents: "none", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: 1400, margin: "0 auto", padding: "0 24px 48px" }}>

        {/* ── TOP NAV ── */}
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "20px 0 24px", borderBottom: "1px solid rgba(255,255,255,0.06)",
          marginBottom: 28,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{
              background: "linear-gradient(135deg, #00D4B4, #6C63FF)",
              borderRadius: 10, padding: 8, display: "flex",
            }}>
              <Shield size={22} color="#fff" />
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#E0E6F0", letterSpacing: 2 }}>
                QUANTUM<span style={{ color: "#00D4B4" }}>SHIELD</span>
              </h1>
              <p style={{ margin: 0, fontSize: 10, color: "#8892A4", letterSpacing: 1 }}>PQC WALLET ANALYTICS — v2 LIVE</p>
            </div>
          </div>

          {/* Chain status */}
          <div style={{ display: "flex", gap: 20, alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8,
              background: "rgba(108,99,255,0.1)", border: "1px solid rgba(108,99,255,0.25)",
              borderRadius: 8, padding: "6px 12px" }}>
              <div style={{ width: 7, height: 7, borderRadius: "50%", background: ETH_COLOR,
                boxShadow: `0 0 8px ${ETH_COLOR}`, animation: "pulse 2s infinite" }} />
              <span style={{ fontSize: 11, color: ETH_COLOR }}>ETH</span>
              <span style={{ fontSize: 11, color: "#8892A4" }}>#{ethBlock.toLocaleString()}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8,
              background: "rgba(0,212,180,0.1)", border: "1px solid rgba(0,212,180,0.25)",
              borderRadius: 8, padding: "6px 12px" }}>
              <div style={{ width: 7, height: 7, borderRadius: "50%", background: ALGO_COLOR,
                boxShadow: `0 0 8px ${ALGO_COLOR}`, animation: "pulse 2s infinite" }} />
              <span style={{ fontSize: 11, color: ALGO_COLOR }}>ALGO</span>
              <span style={{ fontSize: 11, color: "#8892A4" }}>#{algoBlock.toLocaleString()}</span>
            </div>
            <button onClick={() => setLive(l => !l)} style={{
              display: "flex", alignItems: "center", gap: 7,
              background: live ? "rgba(0,212,180,0.12)" : "rgba(255,107,107,0.12)",
              border: `1px solid ${live ? "rgba(0,212,180,0.3)" : "rgba(255,107,107,0.3)"}`,
              borderRadius: 8, padding: "6px 14px", color: live ? ALGO_COLOR : DANGER_COLOR,
              cursor: "pointer", fontSize: 11, transition: "all 0.2s",
            }}>
              <Activity size={13} style={{ animation: live ? "spin 2s linear infinite" : "none" }} />
              {live ? "LIVE" : "PAUSED"}
            </button>
          </div>
        </div>

        {/* ── TABS ── */}
        <div style={{ display: "flex", gap: 4, marginBottom: 28,
          background: "rgba(255,255,255,0.03)", borderRadius: 10, padding: 4,
          border: "1px solid rgba(255,255,255,0.06)", width: "fit-content" }}>
          {tabs.map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)} style={{
              padding: "7px 18px", borderRadius: 7, border: "none", cursor: "pointer",
              background: activeTab === tab ? "rgba(0,212,180,0.15)" : "transparent",
              color: activeTab === tab ? ALGO_COLOR : "#8892A4",
              fontSize: 11, fontFamily: "'Space Mono', monospace",
              letterSpacing: 1, transition: "all 0.2s", textTransform: "uppercase",
              borderBottom: activeTab === tab ? `2px solid ${ALGO_COLOR}` : "2px solid transparent",
            }}>{tab}</button>
          ))}
        </div>

        {/* ══ OVERVIEW TAB ══ */}
        {activeTab === "overview" && (
          <div>
            {/* Stat cards */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 28 }}>
              <StatCard icon={Zap}           label="TOTAL TRANSFERS (24H)" value={totalTransfers.toLocaleString()} delta={+8}     color={ALGO_COLOR} />
              <StatCard icon={AlertTriangle} label="BLOCKED TRANSFERS"      value={totalBlocked}                   delta={-3}     color={WARN_COLOR} />
              <StatCard icon={Shield}        label="AVG THREAT SCORE"       value={`${avgThreat}/100`}             delta={+2}     color={DANGER_COLOR} />
              <StatCard icon={Database}      label="ALGO BATCHES ANCHORED"  value={anchoredBatches}  sub="last 12 batches"        color={ETH_COLOR} />
            </div>

            {/* Charts row */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 }}>

              {/* Transfer volume */}
              <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)",
                borderRadius: 14, padding: "22px 24px" }}>
                <SectionHeader title="TRANSFER VOLUME" sub="24-hour rolling window" icon={Activity} color={ALGO_COLOR} />
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={txHistory}>
                    <defs>
                      <linearGradient id="transferGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={ALGO_COLOR} stopOpacity={0.25} />
                        <stop offset="100%" stopColor={ALGO_COLOR} stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="blockedGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={DANGER_COLOR} stopOpacity={0.2} />
                        <stop offset="100%" stopColor={DANGER_COLOR} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="time" tick={{ fill: "#8892A4", fontSize: 9, fontFamily: "Space Mono" }} tickLine={false} />
                    <YAxis tick={{ fill: "#8892A4", fontSize: 9, fontFamily: "Space Mono" }} tickLine={false} axisLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Area type="monotone" dataKey="transfers" name="Transfers" stroke={ALGO_COLOR} fill="url(#transferGrad)" strokeWidth={2} dot={false} />
                    <Area type="monotone" dataKey="blocked"   name="Blocked"   stroke={DANGER_COLOR} fill="url(#blockedGrad)" strokeWidth={2} dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Threat score trend */}
              <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)",
                borderRadius: 14, padding: "22px 24px" }}>
                <SectionHeader title="THREAT SCORE TREND" sub="average per hour" icon={AlertTriangle} color={WARN_COLOR} />
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={txHistory}>
                    <CartesianGrid stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="time" tick={{ fill: "#8892A4", fontSize: 9, fontFamily: "Space Mono" }} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fill: "#8892A4", fontSize: 9, fontFamily: "Space Mono" }} tickLine={false} axisLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Line type="monotone" dataKey="threatAvg" name="Avg Threat" stroke={WARN_COLOR} strokeWidth={2}
                      dot={false} activeDot={{ r: 5, fill: WARN_COLOR }} />
                    {/* Danger zone */}
                    <Line type="monotone" data={txHistory.map(d => ({ ...d, danger: 70 }))}
                      dataKey="danger" stroke="rgba(255,107,107,0.3)" strokeWidth={1} strokeDasharray="4 3" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Algorand batch bar */}
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)",
              borderRadius: 14, padding: "22px 24px", marginBottom: 24 }}>
              <SectionHeader title="ALGORAND BATCH SIZES" sub="transfers anchored per batch" icon={Globe} color={ETH_COLOR} />
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={batchHistory} barSize={28}>
                  <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} />
                  <XAxis dataKey="batch" tick={{ fill: "#8892A4", fontSize: 10, fontFamily: "Space Mono" }} tickLine={false} />
                  <YAxis tick={{ fill: "#8892A4", fontSize: 9, fontFamily: "Space Mono" }} tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="size" name="Tx Count" radius={[4, 4, 0, 0]}>
                    {batchHistory.map((b, i) => (
                      <Cell key={i} fill={b.status === "anchored" ? ETH_COLOR : WARN_COLOR} opacity={0.8} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* ══ BATCHES TAB ══ */}
        {activeTab === "batches" && (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 28 }}>
              <StatCard icon={Database}   label="TOTAL BATCHES"          value={batchHistory.length}       color={ETH_COLOR} />
              <StatCard icon={CheckCircle} label="ANCHORED TO ALGORAND"  value={anchoredBatches}           color={ALGO_COLOR} />
              <StatCard icon={Clock}       label="AVG ANCHOR LATENCY"    value="~11s" sub="Algorand finality ~4s" color={WARN_COLOR} />
            </div>

            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)",
              borderRadius: 14, padding: "22px 24px", marginBottom: 24 }}>
              <SectionHeader title="BATCH ANCHOR LATENCY (seconds)" sub="time from BatchReady event to Algorand confirmation" icon={Clock} color={ALGO_COLOR} />
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={batchHistory} barSize={32}>
                  <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} />
                  <XAxis dataKey="batch" tick={{ fill: "#8892A4", fontSize: 10, fontFamily: "Space Mono" }} tickLine={false} />
                  <YAxis tick={{ fill: "#8892A4", fontSize: 9, fontFamily: "Space Mono" }} tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="latency" name="Latency (s)" fill={ALGO_COLOR} radius={[4, 4, 0, 0]} opacity={0.8} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Batch table */}
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, overflow: "hidden" }}>
              <div style={{ padding: "18px 24px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                <SectionHeader title="BATCH LOG" sub="latest Ethereum→Algorand anchored batches" icon={Globe} color={ETH_COLOR} />
              </div>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "rgba(255,255,255,0.03)" }}>
                    {["Batch", "Tx Count", "Algo Round", "Latency", "Status"].map(h => (
                      <th key={h} style={{ padding: "10px 20px", textAlign: "left", fontSize: 10,
                        color: "#8892A4", fontFamily: "Space Mono", letterSpacing: 1, fontWeight: 600 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {batchHistory.map((b, i) => (
                    <tr key={i} style={{ borderTop: "1px solid rgba(255,255,255,0.04)",
                      transition: "background 0.2s" }}
                      onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.03)"}
                      onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                    >
                      <td style={{ padding: "12px 20px", fontFamily: "Space Mono", fontSize: 12, color: ETH_COLOR }}>{b.batch}</td>
                      <td style={{ padding: "12px 20px", fontFamily: "Space Mono", fontSize: 12, color: "#E0E6F0" }}>{b.size}</td>
                      <td style={{ padding: "12px 20px", fontFamily: "Space Mono", fontSize: 12, color: "#8892A4" }}>#{b.algoRound.toLocaleString()}</td>
                      <td style={{ padding: "12px 20px", fontFamily: "Space Mono", fontSize: 12, color: "#E0E6F0" }}>{b.latency}s</td>
                      <td style={{ padding: "12px 20px" }}>
                        <span style={{
                          background: b.status === "anchored" ? "rgba(0,212,180,0.15)" : "rgba(255,217,61,0.15)",
                          color:      b.status === "anchored" ? ALGO_COLOR : WARN_COLOR,
                          border:     `1px solid ${b.status === "anchored" ? ALGO_COLOR : WARN_COLOR}40`,
                          borderRadius: 5, padding: "3px 10px", fontSize: 10, letterSpacing: 1,
                        }}>{b.status.toUpperCase()}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ══ DETECTORS TAB ══ */}
        {activeTab === "detectors" && (
          <div>
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)",
              borderRadius: 14, padding: "28px", marginBottom: 24 }}>
              <SectionHeader title="LIVE DETECTOR SCORES" sub="real-time threat analysis engine — updates every 2s" icon={Cpu} color={ALGO_COLOR} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 24, padding: "20px 0" }}>
                {detectors.map((d, i) => (
                  <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16,
                    background: "rgba(255,255,255,0.02)", borderRadius: 12, padding: "24px 16px",
                    border: `1px solid ${d.color}20` }}>
                    <ScoreRing score={d.score} size={100} />
                    <div style={{ textAlign: "center" }}>
                      <p style={{ color: "#E0E6F0", fontSize: 11, fontWeight: 700, marginBottom: 4, letterSpacing: 1 }}>
                        {d.name.replace("\n", " ")}
                      </p>
                      <p style={{ color: "#8892A4", fontSize: 10 }}>weight: {d.weight}%</p>
                    </div>
                    <div style={{ width: "100%", height: 4, background: "rgba(255,255,255,0.06)", borderRadius: 2 }}>
                      <div style={{ height: "100%", width: `${d.score}%`, background: d.color,
                        borderRadius: 2, transition: "width 0.8s ease" }} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Weighted final */}
              <div style={{ marginTop: 16, padding: "18px 24px",
                background: "rgba(0,212,180,0.05)", borderRadius: 10,
                border: "1px solid rgba(0,212,180,0.15)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <p style={{ color: "#8892A4", fontSize: 10, letterSpacing: 1, marginBottom: 4 }}>WEIGHTED THREAT SCORE</p>
                  <p style={{ color: "#E0E6F0", fontSize: 13 }}>
                    (CompAddr×0.35) + (Anomaly×0.25) + (MITM×0.25) + (Replay×0.15)
                  </p>
                </div>
                <div style={{ textAlign: "right" }}>
                  {(() => {
                    const ws = Math.round(
                      detectors[0].score * 0.35 + detectors[1].score * 0.25 +
                      detectors[2].score * 0.25 + detectors[3].score * 0.15
                    );
                    const col = ws < 30 ? ALGO_COLOR : ws < 60 ? WARN_COLOR : DANGER_COLOR;
                    return (
                      <>
                        <p style={{ color: col, fontSize: 36, fontWeight: 700, lineHeight: 1 }}>{ws}</p>
                        <p style={{ color: "#8892A4", fontSize: 10, marginTop: 4 }}>
                          {ws < 30 ? "✓ SAFE" : ws < 60 ? "⚠ REVIEW" : "✗ BLOCKED"}
                        </p>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Detector bar chart */}
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)",
              borderRadius: 14, padding: "22px 24px" }}>
              <SectionHeader title="DETECTOR CONTRIBUTION" sub="weighted score per detector" icon={Activity} color={WARN_COLOR} />
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={detectors.map(d => ({ name: d.name.replace("\n"," "), weighted: Math.round(d.score * d.weight/100), raw: d.score, fill: d.color }))} barSize={42}>
                  <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: "#8892A4", fontSize: 10, fontFamily: "Space Mono" }} tickLine={false} />
                  <YAxis tick={{ fill: "#8892A4", fontSize: 9, fontFamily: "Space Mono" }} tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="weighted" name="Weighted Score" radius={[5, 5, 0, 0]}>
                    {detectors.map((d, i) => <Cell key={i} fill={d.color} opacity={0.85} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* ══ TRANSACTIONS TAB ══ */}
        {activeTab === "transactions" && (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 24 }}>
              <StatCard icon={CheckCircle} label="VERIFIED (PQC)"     value={recentTxns.filter(t => t.verified).length}  color={ALGO_COLOR} />
              <StatCard icon={AlertTriangle} label="HIGH THREAT (>70)" value={recentTxns.filter(t => t.score > 70).length} color={DANGER_COLOR} />
              <StatCard icon={Lock}         label="PQC KEYS REGISTERED" value="2,847" sub="on Ethereum" color={ETH_COLOR} />
            </div>

            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, overflow: "hidden" }}>
              <div style={{ padding: "18px 24px", borderBottom: "1px solid rgba(255,255,255,0.06)",
                display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <SectionHeader title="LIVE TRANSACTION FEED" sub="incoming transfers — updates in real time" icon={Eye} color={ALGO_COLOR} />
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: live ? ALGO_COLOR : "#8892A4" }}>
                  <div style={{ width: 7, height: 7, borderRadius: "50%", background: live ? ALGO_COLOR : "#8892A4",
                    animation: live ? "pulse 1.5s infinite" : "none" }} />
                  {live ? "STREAMING" : "PAUSED"}
                </div>
              </div>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "rgba(255,255,255,0.03)" }}>
                    {["Tx Hash", "From", "To", "Amount (ETH)", "Threat", "Score", "PQC", "Time"].map(h => (
                      <th key={h} style={{ padding: "10px 16px", textAlign: "left", fontSize: 10,
                        color: "#8892A4", fontFamily: "Space Mono", letterSpacing: 1, fontWeight: 600 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recentTxns.map((tx, i) => (
                    <tr key={tx.id} style={{
                      borderTop: "1px solid rgba(255,255,255,0.04)",
                      background: flashRow === tx.id ? "rgba(0,212,180,0.07)" : "transparent",
                      transition: "background 0.6s",
                    }}
                      onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.03)"}
                      onMouseLeave={e => e.currentTarget.style.background = flashRow === tx.id ? "rgba(0,212,180,0.07)" : "transparent"}
                    >
                      <td style={{ padding: "11px 16px", fontFamily: "Space Mono", fontSize: 11, color: ALGO_COLOR }}>{tx.id}</td>
                      <td style={{ padding: "11px 16px", fontFamily: "Space Mono", fontSize: 11, color: "#8892A4" }}>{tx.from}</td>
                      <td style={{ padding: "11px 16px", fontFamily: "Space Mono", fontSize: 11, color: "#8892A4" }}>{tx.to}</td>
                      <td style={{ padding: "11px 16px", fontFamily: "Space Mono", fontSize: 11, color: "#E0E6F0" }}>{tx.amount}</td>
                      <td style={{ padding: "11px 16px" }}><ThreatBadge level={tx.threat} /></td>
                      <td style={{ padding: "11px 16px", fontFamily: "Space Mono", fontSize: 11,
                        color: tx.score < 30 ? ALGO_COLOR : tx.score < 60 ? WARN_COLOR : DANGER_COLOR }}>
                        {tx.score}
                      </td>
                      <td style={{ padding: "11px 16px", fontSize: 14 }}>{tx.verified ? "✅" : "❌"}</td>
                      <td style={{ padding: "11px 16px", fontFamily: "Space Mono", fontSize: 10, color: "#8892A4" }}>{tx.time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&display=swap');
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes spin  { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #070B14; }
        ::-webkit-scrollbar-thumb { background: rgba(0,212,180,0.3); border-radius: 3px; }
      `}</style>
    </div>
  );
}
