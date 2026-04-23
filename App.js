import { useState, useEffect, useCallback } from "react";

// ─── Constants ────────────────────────────────────────────────────────────────
const DEFAULT_ATHLETES = ["Marcus Webb", "Jordan Tate", "Ella Simmons", "Dev Nair", "Sienna Park"];

const CONSTRAINTS = {
  space: ["Full court", "Half court", "Paint only", "Wing zones", "3-point arc restricted", "Custom zone"],
  task: ["No dribble limit", "1-dribble max", "Catch & shoot only", "Score in 5 seconds", "Must pass before shoot", "Custom rule"],
  interpersonal: ["1v1", "2v2", "3v3", "Help defence shell", "Scramble defence", "No switch allowed"],
};
const AFFORDANCES = ["Open driving lane", "Catch in rhythm", "Off-ball screen", "Mismatch created", "High-low read", "Kick-out opportunity"];
const RATINGS = [1, 2, 3, 4, 5];
const METRIC_LABELS = { shotSelection: "Shot Selection", passVsDrive: "Pass vs Drive", readingDefence: "Read Defence" };

// ─── Brand Palette (from logo) ────────────────────────────────────────────────
const C = {
  bg: "#0A0C10",
  card: "#13171F",
  cardAlt: "#1A1F2B",
  border: "#252B38",
  borderLight: "#2E3647",
  orange: "#F97316",
  orangeDeep: "#EA6000",
  blue: "#38BDF8",
  blueDark: "#0EA5E9",
  text: "#FFFFFF",
  soft: "#94A3B8",
  muted: "#475569",
  black: "#080A0E",
};

// ─── Persistent Storage ───────────────────────────────────────────────────────
const STORAGE_KEY = "cla_tracker_v3";
function loadData() {
  try {
    const raw = window.localStorage?.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { logs: [], athletes: DEFAULT_ATHLETES };
}
function saveData(data) {
  try { window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {}
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function avg(arr) {
  const nums = arr.filter((v) => typeof v === "number" && !isNaN(v));
  return nums.length ? (nums.reduce((a, b) => a + b, 0) / nums.length) : null;
}
function fmtAvg(v) { return v === null ? "—" : v.toFixed(1); }
function ratingLabel(v) {
  return v <= 1 ? "Poor" : v <= 2 ? "Below avg" : v <= 3 ? "Average" : v <= 4 ? "Good" : "Elite";
}
function today() { return new Date().toISOString().split("T")[0]; }

function exportCSV(logs) {
  const rows = [
    ["Type","Date","Athlete(s)","Space Constraint","Task Constraint","Interpersonal Constraint",
     "Affordances","Shot Selection","Pass vs Drive","Read Defence","Feel Score","Notes / Key Moment","Wins","Improvements"]
  ];
  logs.forEach((l) => {
    rows.push([
      l.type, l.date,
      l.type === "coach" ? l.athletes.join("; ") : l.athlete,
      l.constraints?.space || "", l.constraints?.task || "", l.constraints?.interpersonal || "",
      l.affordances?.join("; ") || "",
      l.type === "coach" ? l.decisionMetrics?.shotSelection : l.selfRatings?.shotSelection,
      l.type === "coach" ? l.decisionMetrics?.passVsDrive : l.selfRatings?.passVsDrive,
      l.type === "coach" ? l.decisionMetrics?.readingDefence : l.selfRatings?.readingDefence,
      l.feelingScore || "", l.type === "coach" ? l.notes : l.keyMoment,
      l.wins || "", l.improvements || "",
    ]);
  });
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `1thru5_sessions_${today()}.csv`; a.click();
  URL.revokeObjectURL(url);
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = {
  app: { minHeight: "100vh", background: C.bg, fontFamily: "'DM Mono', monospace", color: C.text },

  header: {
    background: `linear-gradient(180deg, #0F1520 0%, ${C.bg} 100%)`,
    borderBottom: `2px solid ${C.orange}44`,
    padding: "0 28px",
    display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap",
    minHeight: "76px",
  },
  logoWrap: { display: "flex", alignItems: "center", gap: "14px", padding: "12px 0" },
  logoImg: { height: "50px", width: "auto", filter: "drop-shadow(0 0 10px rgba(249,115,22,0.35))" },
  logoText: { display: "flex", flexDirection: "column", gap: "2px" },
  logoMain: { fontSize: "16px", fontWeight: "700", color: C.text, letterSpacing: "0.3px", lineHeight: 1.15 },
  logoSub: { fontSize: "9px", color: C.orange, letterSpacing: "3.5px", textTransform: "uppercase", fontWeight: "700" },

  navWrap: { display: "flex", gap: "3px", background: C.card, border: `1px solid ${C.border}`, borderRadius: "10px", padding: "4px", flexWrap: "wrap" },
  navBtn: (a) => ({ padding: "7px 14px", borderRadius: "7px", border: "none", background: a ? C.orange : "transparent", color: a ? "#fff" : C.soft, fontFamily: "'DM Mono', monospace", fontSize: "11px", fontWeight: "700", letterSpacing: "1px", textTransform: "uppercase", cursor: "pointer", transition: "all .15s", boxShadow: a ? `0 0 12px ${C.orange}55` : "none" }),

  main: { maxWidth: "1100px", margin: "0 auto", padding: "28px 20px" },
  sectionHdr: { fontSize: "10px", letterSpacing: "3.5px", color: C.orange, textTransform: "uppercase", fontWeight: "700", marginBottom: "20px", display: "flex", alignItems: "center", gap: "10px" },
  sectionLine: { flex: 1, height: "1px", background: `linear-gradient(90deg, ${C.orange}55, transparent)` },

  card: { background: C.card, border: `1px solid ${C.border}`, borderRadius: "14px", padding: "22px", marginBottom: "14px" },
  cardHdr: { fontSize: "11px", fontWeight: "700", letterSpacing: "2px", textTransform: "uppercase", color: C.soft, marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" },
  cardBar: (col) => ({ width: "3px", height: "14px", borderRadius: "2px", background: col }),

  g2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" },
  g3: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "14px" },

  lbl: { fontSize: "10px", color: C.muted, letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "5px", display: "block" },
  inp: { width: "100%", background: C.black, border: `1px solid ${C.border}`, borderRadius: "8px", color: C.text, fontFamily: "'DM Mono', monospace", fontSize: "13px", padding: "9px 13px", outline: "none", boxSizing: "border-box" },
  sel: { width: "100%", background: C.black, border: `1px solid ${C.border}`, borderRadius: "8px", color: C.text, fontFamily: "'DM Mono', monospace", fontSize: "13px", padding: "9px 13px", outline: "none", boxSizing: "border-box", appearance: "none" },
  ta: { width: "100%", background: C.black, border: `1px solid ${C.border}`, borderRadius: "8px", color: C.text, fontFamily: "'DM Mono', monospace", fontSize: "13px", padding: "9px 13px", outline: "none", resize: "vertical", minHeight: "72px", boxSizing: "border-box" },

  chip: (a, col) => ({ padding: "5px 13px", borderRadius: "6px", border: `1px solid ${a ? col : C.border}`, background: a ? `${col}22` : "transparent", color: a ? col : C.muted, fontSize: "11px", fontWeight: "600", cursor: "pointer", fontFamily: "'DM Mono', monospace", transition: "all .12s" }),
  chipWrap: { display: "flex", flexWrap: "wrap", gap: "7px", marginTop: "8px" },
  tag: (a) => ({ padding: "5px 13px", borderRadius: "6px", border: `1px solid ${a ? C.blue : C.border}`, background: a ? `${C.blue}22` : "transparent", color: a ? C.blue : C.muted, fontSize: "11px", fontWeight: "600", cursor: "pointer", fontFamily: "'DM Mono', monospace", transition: "all .12s" }),

  ratingRow: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "13px" },
  ratingLbl: { fontSize: "12px", color: C.soft, flex: "1" },
  ratingBtns: { display: "flex", gap: "5px" },
  ratingBtn: (a, col) => ({ width: "34px", height: "34px", borderRadius: "7px", border: `1px solid ${a ? col : C.border}`, background: a ? `${col}33` : C.black, color: a ? col : C.muted, fontFamily: "'DM Mono', monospace", fontSize: "13px", fontWeight: "700", cursor: "pointer", transition: "all .12s" }),
  ratingHint: { fontSize: "10px", color: C.muted, width: "64px", textAlign: "right" },

  btn: (v = "primary") => ({ padding: "11px 26px", borderRadius: "9px", border: "none", background: v === "primary" ? C.orange : v === "blue" ? C.blue : v === "ghost" ? "transparent" : C.border, color: v === "ghost" ? C.muted : v === "blue" ? C.black : "#fff", fontFamily: "'DM Mono', monospace", fontSize: "11px", fontWeight: "700", letterSpacing: "1.5px", textTransform: "uppercase", cursor: "pointer", transition: "all .15s", boxShadow: v === "primary" ? `0 0 18px ${C.orange}44` : v === "blue" ? `0 0 18px ${C.blue}33` : "none" }),

  divider: { height: "1px", background: C.border, margin: "18px 0" },
  pill: (col) => ({ display: "inline-block", padding: "2px 9px", borderRadius: "4px", background: `${col}22`, color: col, fontSize: "10px", fontWeight: "700", letterSpacing: ".8px", textTransform: "uppercase", marginRight: "5px", marginBottom: "3px" }),

  statCard: (col) => ({ background: C.card, border: `1px solid ${col}33`, borderRadius: "12px", padding: "18px 20px", display: "flex", flexDirection: "column", gap: "5px", position: "relative", overflow: "hidden" }),
  statGlow: (col) => ({ position: "absolute", top: 0, right: 0, width: "50px", height: "50px", borderRadius: "0 12px 0 50px", background: `${col}15` }),
  statVal: (col) => ({ fontSize: "32px", fontWeight: "700", color: col, lineHeight: 1 }),
  statLbl: { fontSize: "9px", color: C.muted, letterSpacing: "2px", textTransform: "uppercase" },

  barBg: { background: C.black, borderRadius: "3px", height: "5px", marginBottom: "3px" },
  bar: (pct, col) => ({ width: `${Math.min(pct || 0, 100)}%`, height: "5px", borderRadius: "3px", background: col, transition: "width .5s ease" }),

  logItem: (col) => ({ background: C.black, border: `1px solid ${C.border}`, borderLeft: `3px solid ${col}`, borderRadius: "10px", padding: "14px 18px", marginBottom: "9px" }),
  logMeta: { fontSize: "10px", color: C.muted, letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "7px" },

  empty: { textAlign: "center", padding: "40px 20px", color: C.muted, fontSize: "12px" },
  danger: { padding: "7px 16px", borderRadius: "7px", border: `1px solid #EF444433`, background: "#EF444411", color: "#EF4444", fontFamily: "'DM Mono', monospace", fontSize: "11px", fontWeight: "700", cursor: "pointer" },
};

// ─── Components ───────────────────────────────────────────────────────────────
function RatingRow({ label, value, onChange, color = C.orange }) {
  return (
    <div style={s.ratingRow}>
      <span style={s.ratingLbl}>{label}</span>
      <div style={s.ratingBtns}>
        {RATINGS.map((r) => <button key={r} style={s.ratingBtn(value === r, color)} onClick={() => onChange(r)}>{r}</button>)}
      </div>
      <span style={s.ratingHint}>{ratingLabel(value)}</span>
    </div>
  );
}

function CardHdr({ children, color = C.orange }) {
  return <div style={s.cardHdr}><div style={s.cardBar(color)} />{children}</div>;
}

function SectionHdr({ children }) {
  return <div style={s.sectionHdr}>{children}<div style={s.sectionLine} /></div>;
}

// ─── Roster ───────────────────────────────────────────────────────────────────
function RosterManager({ athletes, onUpdate }) {
  const [newName, setNewName] = useState("");
  const [confirm, setConfirm] = useState(null);
  const add = () => {
    const name = newName.trim();
    if (!name || athletes.includes(name)) return;
    onUpdate([...athletes, name]); setNewName("");
  };
  const remove = (name) => { onUpdate(athletes.filter((a) => a !== name)); setConfirm(null); };
  return (
    <div style={s.card}>
      <CardHdr color={C.orange}>Athlete Roster</CardHdr>
      <div style={{ display: "flex", gap: "8px", marginBottom: "18px" }}>
        <input style={{ ...s.inp, flex: 1 }} placeholder="Add new athlete name..." value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
        <button style={s.btn("blue")} onClick={add}>+ Add</button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {athletes.length === 0 && <div style={s.empty}>No athletes on roster yet.</div>}
        {athletes.map((a) => (
          <div key={a} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: C.black, border: `1px solid ${C.border}`, borderRadius: "8px", padding: "10px 14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{ width: "7px", height: "7px", borderRadius: "50%", background: C.orange }} />
              <span style={{ fontSize: "13px", color: C.text }}>{a}</span>
            </div>
            {confirm === a ? (
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <span style={{ fontSize: "11px", color: C.muted }}>Remove?</span>
                <button style={s.danger} onClick={() => remove(a)}>Yes</button>
                <button style={s.btn("ghost")} onClick={() => setConfirm(null)}>Cancel</button>
              </div>
            ) : (
              <button style={s.danger} onClick={() => setConfirm(a)}>Remove</button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Athlete History ──────────────────────────────────────────────────────────
function AthleteHistory({ logs, athletes }) {
  const [selected, setSelected] = useState(athletes[0] || "");
  const athleteLogs = logs.filter((l) => l.type === "athlete" ? l.athlete === selected : l.athletes?.includes(selected)).sort((a, b) => b.date.localeCompare(a.date));
  const selfLogs = athleteLogs.filter((l) => l.type === "athlete");
  const coachLogs = athleteLogs.filter((l) => l.type === "coach");
  const metrics = ["shotSelection", "passVsDrive", "readingDefence"];
  const selfAvgs = metrics.reduce((acc, k) => { acc[k] = avg(selfLogs.map((l) => l.selfRatings?.[k]).filter(Boolean)); return acc; }, {});
  const coachAvgs = metrics.reduce((acc, k) => { acc[k] = avg(coachLogs.map((l) => l.decisionMetrics?.[k]).filter(Boolean)); return acc; }, {});
  const feelAvg = avg(selfLogs.map((l) => l.feelingScore).filter(Boolean));
  return (
    <div>
      <div style={s.card}>
        <CardHdr color={C.blue}>Select Athlete</CardHdr>
        <div style={s.chipWrap}>{athletes.map((a) => <button key={a} style={s.chip(selected === a, C.blue)} onClick={() => setSelected(a)}>{a}</button>)}</div>
      </div>
      {selected && <>
        <div style={{ ...s.g3, marginBottom: "14px" }}>
          {[[coachLogs.length, "Coach Sessions", C.orange],[selfLogs.length, "Self Logs", C.blue],[fmtAvg(feelAvg) + "/5", "Avg Feel", "#A78BFA"]].map(([val, label, col]) => (
            <div key={label} style={s.statCard(col)}>
              <div style={s.statGlow(col)} />
              <span style={{ ...s.statVal(col), fontSize: String(val).length > 4 ? "18px" : "32px" }}>{val}</span>
              <span style={s.statLbl}>{label}</span>
            </div>
          ))}
        </div>
        <div style={s.card}>
          <CardHdr color={C.orange}>Decision Metric Comparison — {selected}</CardHdr>
          {metrics.map((key) => (
            <div key={key} style={{ marginBottom: "16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
                <span style={{ fontSize: "12px", color: C.soft }}>{METRIC_LABELS[key]}</span>
                <div style={{ display: "flex", gap: "14px" }}>
                  <span style={{ fontSize: "10px", color: C.orange }}>Coach: {fmtAvg(coachAvgs[key])}</span>
                  <span style={{ fontSize: "10px", color: C.blue }}>Self: {fmtAvg(selfAvgs[key])}</span>
                </div>
              </div>
              <div style={s.barBg}><div style={s.bar((coachAvgs[key] / 5) * 100, C.orange)} /></div>
              <div style={s.barBg}><div style={s.bar((selfAvgs[key] / 5) * 100, C.blue)} /></div>
            </div>
          ))}
        </div>
        <div style={s.card}>
          <CardHdr color={C.blue}>Session History — {selected}</CardHdr>
          {athleteLogs.length === 0 && <div style={s.empty}>No sessions recorded for this athlete yet.</div>}
          {athleteLogs.map((l) => (
            <div key={l.id} style={s.logItem(l.type === "coach" ? C.orange : C.blue)}>
              <div style={s.logMeta}>{l.date} — <span style={{ color: l.type === "coach" ? C.orange : C.blue }}>{l.type === "coach" ? "Coach Session" : "Self Log"}</span></div>
              {l.type === "coach" && <>
                <div style={{ marginBottom: "6px" }}>
                  {Object.values(l.constraints || {}).filter(Boolean).map((c) => <span key={c} style={s.pill(C.orange)}>{c}</span>)}
                  {(l.affordances || []).map((a) => <span key={a} style={s.pill(C.blue)}>{a}</span>)}
                </div>
                <div style={{ display: "flex", gap: "14px", marginBottom: "6px", flexWrap: "wrap" }}>
                  {metrics.map((k) => <span key={k} style={{ fontSize: "11px", color: C.soft }}>{METRIC_LABELS[k]}: <span style={{ color: C.orange }}>{l.decisionMetrics?.[k] ?? "—"}</span></span>)}
                </div>
                {l.notes && <div style={{ fontSize: "12px", color: C.muted }}>{l.notes}</div>}
              </>}
              {l.type === "athlete" && <>
                <div style={{ display: "flex", gap: "14px", marginBottom: "6px", flexWrap: "wrap" }}>
                  {metrics.map((k) => <span key={k} style={{ fontSize: "11px", color: C.soft }}>{METRIC_LABELS[k]}: <span style={{ color: C.blue }}>{l.selfRatings?.[k] ?? "—"}</span></span>)}
                  <span style={{ fontSize: "11px", color: C.soft }}>Feel: <span style={{ color: "#A78BFA" }}>{l.feelingScore}/5</span></span>
                </div>
                {l.perceivedConstraint && <div style={{ fontSize: "12px", color: C.muted, marginBottom: "3px" }}>Constraint feel: {l.perceivedConstraint}</div>}
                {l.keyMoment && <div style={{ fontSize: "12px", color: C.muted, marginBottom: "3px" }}>Key moment: {l.keyMoment}</div>}
                {l.wins && <div style={{ fontSize: "12px", color: C.muted, marginBottom: "2px" }}>✓ {l.wins}</div>}
                {l.improvements && <div style={{ fontSize: "12px", color: C.muted }}>↑ {l.improvements}</div>}
              </>}
            </div>
          ))}
        </div>
      </>}
    </div>
  );
}

// ─── Coach Log Form ───────────────────────────────────────────────────────────
function CoachLogForm({ athletes, onSave }) {
  const blank = () => ({ date: today(), athletes: [], constraints: { space: "", task: "", interpersonal: "" }, affordances: [], decisionMetrics: { shotSelection: 3, passVsDrive: 3, readingDefence: 3 }, notes: "" });
  const [log, setLog] = useState(blank());
  const [saved, setSaved] = useState(false);
  const toggleAthlete = (n) => setLog((l) => ({ ...l, athletes: l.athletes.includes(n) ? l.athletes.filter((a) => a !== n) : [...l.athletes, n] }));
  const toggleAffordance = (a) => setLog((l) => ({ ...l, affordances: l.affordances.includes(a) ? l.affordances.filter((x) => x !== a) : [...l.affordances, a] }));
  const setConstraint = (t, v) => setLog((l) => ({ ...l, constraints: { ...l.constraints, [t]: v } }));
  const setMetric = (k, v) => setLog((l) => ({ ...l, decisionMetrics: { ...l.decisionMetrics, [k]: v } }));
  const handleSave = () => {
    if (!log.athletes.length) { alert("Select at least one athlete."); return; }
    onSave({ ...log, type: "coach", id: Date.now() });
    setLog(blank()); setSaved(true); setTimeout(() => setSaved(false), 2500);
  };
  return (
    <div>
      <div style={s.card}>
        <CardHdr color={C.orange}>Session Info</CardHdr>
        <div><label style={s.lbl}>Date</label><input type="date" style={{ ...s.inp, maxWidth: "200px" }} value={log.date} onChange={(e) => setLog((l) => ({ ...l, date: e.target.value }))} /></div>
        <div style={{ marginTop: "14px" }}>
          <label style={s.lbl}>Athletes in session</label>
          <div style={s.chipWrap}>{athletes.map((a) => <button key={a} style={s.chip(log.athletes.includes(a), C.orange)} onClick={() => toggleAthlete(a)}>{a}</button>)}</div>
        </div>
      </div>
      <div style={s.card}>
        <CardHdr color={C.blue}>Constraints Applied</CardHdr>
        <div style={s.g3}>
          {["space", "task", "interpersonal"].map((t) => (
            <div key={t}><label style={s.lbl}>{t}</label>
              <select style={s.sel} value={log.constraints[t]} onChange={(e) => setConstraint(t, e.target.value)}>
                <option value="">Select...</option>
                {CONSTRAINTS[t].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          ))}
        </div>
        <div style={{ marginTop: "14px" }}>
          <label style={s.lbl}>Affordances Observed</label>
          <div style={s.chipWrap}>{AFFORDANCES.map((a) => <button key={a} style={s.tag(log.affordances.includes(a))} onClick={() => toggleAffordance(a)}>{a}</button>)}</div>
        </div>
      </div>
      <div style={s.card}>
        <CardHdr color={C.orange}>Decision-Making Metrics</CardHdr>
        <RatingRow label="Shot Selection Quality" value={log.decisionMetrics.shotSelection} onChange={(v) => setMetric("shotSelection", v)} color={C.orange} />
        <RatingRow label="Pass vs Drive Decisions" value={log.decisionMetrics.passVsDrive} onChange={(v) => setMetric("passVsDrive", v)} color={C.orange} />
        <RatingRow label="Reading the Defence" value={log.decisionMetrics.readingDefence} onChange={(v) => setMetric("readingDefence", v)} color={C.orange} />
      </div>
      <div style={s.card}>
        <CardHdr color={C.blue}>Coach Notes</CardHdr>
        <textarea style={s.ta} placeholder="Observations, coaching cues applied, key moments..." value={log.notes} onChange={(e) => setLog((l) => ({ ...l, notes: e.target.value }))} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
        <button style={s.btn("primary")} onClick={handleSave}>Save Coach Log →</button>
        {saved && <span style={{ fontSize: "11px", color: C.blue, letterSpacing: "1px" }}>✓ SESSION SAVED</span>}
      </div>
    </div>
  );
}

// ─── Athlete Log Form ─────────────────────────────────────────────────────────
function AthleteLogForm({ athletes, onSave }) {
  const blank = () => ({ athlete: "", date: today(), selfRatings: { shotSelection: 3, passVsDrive: 3, readingDefence: 3 }, perceivedConstraint: "", keyMoment: "", feelingScore: 3, wins: "", improvements: "" });
  const [log, setLog] = useState(blank());
  const [saved, setSaved] = useState(false);
  const setRating = (k, v) => setLog((l) => ({ ...l, selfRatings: { ...l.selfRatings, [k]: v } }));
  const handleSave = () => {
    if (!log.athlete) { alert("Select your name."); return; }
    onSave({ ...log, type: "athlete", id: Date.now() });
    setLog(blank()); setSaved(true); setTimeout(() => setSaved(false), 2500);
  };
  return (
    <div>
      <div style={s.card}>
        <CardHdr color={C.blue}>Your Details</CardHdr>
        <div style={s.g2}>
          <div><label style={s.lbl}>Your Name</label>
            <select style={s.sel} value={log.athlete} onChange={(e) => setLog((l) => ({ ...l, athlete: e.target.value }))}>
              <option value="">Select athlete...</option>
              {athletes.map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
          <div><label style={s.lbl}>Date</label><input type="date" style={s.inp} value={log.date} onChange={(e) => setLog((l) => ({ ...l, date: e.target.value }))} /></div>
        </div>
      </div>
      <div style={s.card}>
        <CardHdr color={C.blue}>Self-Ratings</CardHdr>
        <RatingRow label="Shot Selection Quality" value={log.selfRatings.shotSelection} onChange={(v) => setRating("shotSelection", v)} color={C.blue} />
        <RatingRow label="Pass vs Drive Decisions" value={log.selfRatings.passVsDrive} onChange={(v) => setRating("passVsDrive", v)} color={C.blue} />
        <RatingRow label="Reading the Defence" value={log.selfRatings.readingDefence} onChange={(v) => setRating("readingDefence", v)} color={C.blue} />
        <div style={s.divider} />
        <RatingRow label="Overall Session Feel" value={log.feelingScore} onChange={(v) => setLog((l) => ({ ...l, feelingScore: v }))} color="#A78BFA" />
      </div>
      <div style={s.card}>
        <CardHdr color={C.orange}>Session Reflection</CardHdr>
        <div style={{ marginBottom: "14px" }}>
          <label style={s.lbl}>How did the constraints feel?</label>
          <input style={s.inp} placeholder="e.g. The 1-dribble rule forced me to move earlier..." value={log.perceivedConstraint} onChange={(e) => setLog((l) => ({ ...l, perceivedConstraint: e.target.value }))} />
        </div>
        <div style={{ marginBottom: "14px" }}>
          <label style={s.lbl}>Key moment from today</label>
          <input style={s.inp} placeholder="e.g. Caught the mismatch on the wing in game 3..." value={log.keyMoment} onChange={(e) => setLog((l) => ({ ...l, keyMoment: e.target.value }))} />
        </div>
        <div style={s.g2}>
          <div><label style={s.lbl}>Wins today</label><textarea style={{ ...s.ta, minHeight: "60px" }} placeholder="What did you do well?" value={log.wins} onChange={(e) => setLog((l) => ({ ...l, wins: e.target.value }))} /></div>
          <div><label style={s.lbl}>Areas to improve</label><textarea style={{ ...s.ta, minHeight: "60px" }} placeholder="What will you work on?" value={log.improvements} onChange={(e) => setLog((l) => ({ ...l, improvements: e.target.value }))} /></div>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
        <button style={s.btn("blue")} onClick={handleSave}>Save My Log →</button>
        {saved && <span style={{ fontSize: "11px", color: C.blue, letterSpacing: "1px" }}>✓ LOG SAVED</span>}
      </div>
    </div>
  );
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
function Dashboard({ logs, onExport }) {
  const coachLogs = logs.filter((l) => l.type === "coach");
  const athleteLogs = logs.filter((l) => l.type === "athlete");
  const constraintCounts = {};
  coachLogs.forEach((l) => Object.values(l.constraints || {}).filter(Boolean).forEach((v) => { constraintCounts[v] = (constraintCounts[v] || 0) + 1; }));
  const topConstraint = Object.entries(constraintCounts).sort((a, b) => b[1] - a[1])[0];
  const affordanceCounts = {};
  coachLogs.forEach((l) => (l.affordances || []).forEach((a) => { affordanceCounts[a] = (affordanceCounts[a] || 0) + 1; }));
  const metrics = ["shotSelection", "passVsDrive", "readingDefence"];
  return (
    <div>
      <div style={{ ...s.g3, marginBottom: "16px" }}>
        {[[coachLogs.length, "Coach Sessions", C.orange],[athleteLogs.length, "Athlete Self-Logs", C.blue],[topConstraint ? topConstraint[0] : "—", "Top Constraint", "#A78BFA"]].map(([val, label, col]) => (
          <div key={label} style={s.statCard(col)}>
            <div style={s.statGlow(col)} />
            <span style={{ ...s.statVal(col), fontSize: typeof val === "string" && val.length > 6 ? "15px" : "32px", paddingTop: typeof val === "string" && val.length > 6 ? "6px" : "0" }}>{val}</span>
            <span style={s.statLbl}>{label}</span>
          </div>
        ))}
      </div>
      <div style={s.g2}>
        <div style={s.card}>
          <CardHdr color={C.orange}>Decision Metric Averages</CardHdr>
          {metrics.map((key) => {
            const cVal = avg(coachLogs.map((l) => l.decisionMetrics?.[key]).filter(Boolean));
            const aVal = avg(athleteLogs.map((l) => l.selfRatings?.[key]).filter(Boolean));
            return (
              <div key={key} style={{ marginBottom: "14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
                  <span style={{ fontSize: "11px", color: C.soft }}>{METRIC_LABELS[key]}</span>
                  <div style={{ display: "flex", gap: "12px" }}>
                    <span style={{ fontSize: "10px", color: C.orange }}>Coach: {fmtAvg(cVal)}</span>
                    <span style={{ fontSize: "10px", color: C.blue }}>Self: {fmtAvg(aVal)}</span>
                  </div>
                </div>
                <div style={s.barBg}><div style={s.bar((cVal / 5) * 100, C.orange)} /></div>
                <div style={s.barBg}><div style={s.bar((aVal / 5) * 100, C.blue)} /></div>
              </div>
            );
          })}
          <div style={{ display: "flex", gap: "14px", marginTop: "10px" }}>
            {[["Coach Rating", C.orange],["Self-Rating", C.blue]].map(([label, col]) => (
              <div key={label} style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                <div style={{ width: 8, height: 8, borderRadius: 2, background: col }} />
                <span style={{ fontSize: "10px", color: C.muted }}>{label}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={s.card}>
          <CardHdr color={C.blue}>Affordances Spotted</CardHdr>
          {Object.keys(affordanceCounts).length === 0 && <div style={{ color: C.muted, fontSize: "12px" }}>No affordance data yet.</div>}
          {Object.entries(affordanceCounts).sort((a, b) => b[1] - a[1]).map(([aff, count]) => (
            <div key={aff} style={{ marginBottom: "11px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                <span style={{ fontSize: "11px", color: C.soft }}>{aff}</span>
                <span style={{ fontSize: "10px", color: C.orange }}>{count}×</span>
              </div>
              <div style={s.barBg}><div style={s.bar(coachLogs.length ? (count / coachLogs.length) * 100 : 0, `${C.blue}99`)} /></div>
            </div>
          ))}
        </div>
      </div>
      <div style={s.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
          <CardHdr color={C.orange}>Recent Logs</CardHdr>
          {logs.length > 0 && <button style={s.btn("blue")} onClick={onExport}>⬇ Export CSV</button>}
        </div>
        {logs.length === 0 && <div style={s.empty}>No logs yet — add a coach or athlete session to get started.</div>}
        {[...logs].reverse().slice(0, 10).map((l) => (
          <div key={l.id} style={s.logItem(l.type === "coach" ? C.orange : C.blue)}>
            <div style={s.logMeta}>{l.date} — <span style={{ color: l.type === "coach" ? C.orange : C.blue }}>{l.type === "coach" ? "Coach Log" : "Athlete Self-Log"}</span></div>
            <div style={{ marginBottom: "5px" }}>
              {l.type === "coach" && l.athletes.map((a) => <span key={a} style={s.pill(C.orange)}>{a}</span>)}
              {l.type === "athlete" && <span style={s.pill(C.blue)}>{l.athlete}</span>}
              {l.type === "coach" && Object.values(l.constraints || {}).filter(Boolean).map((c) => <span key={c} style={s.pill(C.blue)}>{c}</span>)}
              {l.type === "athlete" && <span style={s.pill("#A78BFA")}>Feel {l.feelingScore}/5</span>}
            </div>
            {l.notes && <div style={{ fontSize: "11px", color: C.muted }}>{l.notes}</div>}
            {l.keyMoment && <div style={{ fontSize: "11px", color: C.muted }}>Key: {l.keyMoment}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── App Shell ────────────────────────────────────────────────────────────────
const TABS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "coach", label: "Coach Log" },
  { id: "athlete", label: "Athlete Log" },
  { id: "history", label: "Athlete History" },
  { id: "roster", label: "Roster" },
];

export default function App() {
  const [tab, setTab] = useState("dashboard");
  const [data, setData] = useState(() => loadData());

  useEffect(() => { saveData(data); }, [data]);
  const addLog = useCallback((log) => { setData((d) => ({ ...d, logs: [...d.logs, log] })); setTab("dashboard"); }, []);
  const updateAthletes = useCallback((athletes) => { setData((d) => ({ ...d, athletes })); }, []);

  return (
    <div style={s.app}>
      <header style={s.header}>
        <div style={s.logoWrap}>
          <img src="/logo.png" alt="1 Thru 5 Basketball Academy" style={s.logoImg} />
          <div style={s.logoText}>
            <span style={s.logoMain}>1 Thru 5 Basketball Academy</span>
            <span style={s.logoSub}>CLA Session Tracker</span>
          </div>
        </div>
        <nav style={s.navWrap}>
          {TABS.map((t) => <button key={t.id} style={s.navBtn(tab === t.id)} onClick={() => setTab(t.id)}>{t.label}</button>)}
        </nav>
      </header>
      <main style={s.main}>
        <SectionHdr>{TABS.find((t) => t.id === tab)?.label}</SectionHdr>
        {tab === "dashboard" && <Dashboard logs={data.logs} onExport={() => exportCSV(data.logs)} />}
        {tab === "coach" && <CoachLogForm athletes={data.athletes} onSave={addLog} />}
        {tab === "athlete" && <AthleteLogForm athletes={data.athletes} onSave={addLog} />}
        {tab === "history" && <AthleteHistory logs={data.logs} athletes={data.athletes} />}
        {tab === "roster" && <RosterManager athletes={data.athletes} onUpdate={updateAthletes} />}
      </main>
    </div>
  );
}
