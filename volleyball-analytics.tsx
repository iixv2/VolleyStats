import { useState, useCallback, useMemo } from "react";

// ─── THEME ────────────────────────────────────────────────────────────────────
const T = {
  bg: "#0F172A", surface: "#1E293B", surfaceHigh: "#263248",
  surfaceMid: "#1a2744", border: "#334155", borderLight: "#475569",
  blue: "#3B82F6", blueGlow: "#60A5FA", blueDim: "rgba(59,130,246,.12)",
  green: "#10B981", greenGlow: "#34D399", greenDim: "rgba(16,185,129,.12)",
  amber: "#F59E0B", amberGlow: "#FCD34D", amberDim: "rgba(245,158,11,.12)",
  purple: "#8B5CF6", purpleGlow: "#A78BFA", purpleDim: "rgba(139,92,246,.12)",
  red: "#EF4444", redDim: "rgba(239,68,68,.12)",
  textPrimary: "#F1F5F9", textSecondary: "#94A3B8", textMuted: "#475569",
};

const POSITIONS = [
  "Setter", "Outside Hitter (OH)", "Opposite Hitter (OPP)",
  "Middle Blocker (MB)", "Libero", "Defensive Specialist (DS)",
];

const POS_SHORT = {
  "Setter": "S", "Outside Hitter (OH)": "OH", "Opposite Hitter (OPP)": "OPP",
  "Middle Blocker (MB)": "MB", "Libero": "L", "Defensive Specialist (DS)": "DS",
};

const POS_COLOR = {
  "Setter": T.blue, "Outside Hitter (OH)": T.amber, "Opposite Hitter (OPP)": T.amber,
  "Middle Blocker (MB)": T.green, "Libero": T.purple, "Defensive Specialist (DS)": T.purple,
};

// ─── DEFAULT SET STATE ────────────────────────────────────────────────────────
const defaultSetData = () => ({
  position: "",
  // Standard
  score: "", servesIn: "", servesOut: "", servesAce: "", servesNet: "",
  coversGood: "", coversBad: "",
  // ── SETTER ──
  setsExcellent: "", setsPositive: "", setsPoor: "",          // in-system quality
  faultDouble: "", faultCatch: "", faultWrongChoice: "",      // setting faults
  dumpsPoint: "", dumpsError: "", dumpsBlocked: "", dumpsAlive: "", // dumps v2
  joutsWon: "", joutsLost: "",                                // jousts
  blockMonster: "", blockTouch: "",                           // setter blocks
  // ── OH / OPP ──
  hardSpikesIn: "", spikesOut: "", spikesBlocked: "", spikesBCovered: "", // attack mechanics
  crossKills: "", lineKills: "", tooling: "", rollsIn: "", tipsCovered: "", // variance
  pass3: "", pass2: "", pass1: "", passShank: "",             // serve reception quality
  // ── MB ──
  quickTempo: "", bQuick: "", slideKills: "", backQuick: "", mbAttBlocked: "", // attacks
  soloBlock: "", assistBlock: "", blockDeflect: "", toolAllowed: "", blockError: "", // blocking
  // ── LIBERO / DS ──
  passPerfect: "", passGood: "", passOver: "", passError: "",  // passing
  digHard: "", digFree: "", digTip: "", digMiss: "",           // digging
  transGood: "", transBad: "",                                 // transition
});

// ─── VISIBILITY HELPERS ───────────────────────────────────────────────────────
const isLibDS = (p) => p === "Libero" || p === "Defensive Specialist (DS)";
const isOHOPP = (p) => p === "Outside Hitter (OH)" || p === "Opposite Hitter (OPP)";
const isSetter = (p) => p === "Setter";
const isMB = (p) => p === "Middle Blocker (MB)";
const hasBlocks = (p) => isSetter(p) || isOHOPP(p) || isMB(p);
const hasServes = (p) => !isLibDS(p);
const hasScore = (p) => !isLibDS(p);

// ─── ANALYTICS ENGINE v2 ──────────────────────────────────────────────────────
const calcSetAnalytics = (s) => {
  const n = (v) => parseFloat(v) || 0;
  const pct = (num, den) => den === 0 ? null : parseFloat(((num / den) * 100).toFixed(1));
  const round2 = (v) => parseFloat(v.toFixed(2));

  // ── Setter ──
  const totalSets = n(s.setsExcellent) + n(s.setsPositive) + n(s.setsPoor);
  const settingQuality = pct(n(s.setsExcellent) + n(s.setsPositive), totalSets); // "in-system %"
  const settingExcPct = pct(n(s.setsExcellent), totalSets);
  const totalDumps = n(s.dumpsPoint) + n(s.dumpsError) + n(s.dumpsBlocked) + n(s.dumpsAlive);
  const dumpSucc = pct(n(s.dumpsPoint), totalDumps);

  // ── Serves ──
  const totalServes = n(s.servesIn) + n(s.servesOut) + n(s.servesAce) + n(s.servesNet);
  const serveAcc = pct(n(s.servesIn) + n(s.servesAce), totalServes);

  // ── OH/OPP Attacking Efficiency (FIVB: (Kills - Errors - Blocks) / Total) ──
  const kills = n(s.hardSpikesIn) + n(s.crossKills) + n(s.lineKills) + n(s.tooling) + n(s.rollsIn);
  const attackErrors = n(s.spikesOut);
  const attacksBlocked = n(s.spikesBlocked);
  const totalOHAttacks = kills + attackErrors + attacksBlocked + n(s.spikesBCovered);
  const attackEff = totalOHAttacks === 0 ? null
    : round2((kills - attackErrors - attacksBlocked) / totalOHAttacks); // -1.0 to 1.0
  const attackSuccPct = pct(kills, totalOHAttacks);

  // ── Serve Reception (FIVB 0-3 Passer Rating) ──
  // Perfect(3)=3pts, Good(2)=2pts, OOS(1)=1pt, Shank(0)=0pts
  const totalPasses = n(s.pass3) + n(s.pass2) + n(s.pass1) + n(s.passShank);
  const passerRating = totalPasses === 0 ? null
    : round2((n(s.pass3) * 3 + n(s.pass2) * 2 + n(s.pass1) * 1) / totalPasses);
  const passEffPct = pct(n(s.pass3) + n(s.pass2), totalPasses);

  // ── MB Attack Efficiency (FIVB) ──
  const mbKills = n(s.quickTempo) + n(s.bQuick) + n(s.slideKills) + n(s.backQuick);
  const mbErrors = n(s.mbAttBlocked);
  const totalMBAttacks = mbKills + mbErrors;
  const mbAttEff = totalMBAttacks === 0 ? null
    : round2((mbKills - mbErrors) / totalMBAttacks);
  const mbAttPct = pct(mbKills, totalMBAttacks);

  // ── Blocking (MB advanced) ──
  const totalMBBlocks = n(s.soloBlock) + n(s.assistBlock) + n(s.blockDeflect) + n(s.toolAllowed) + n(s.blockError);
  const blockKillRate = pct(n(s.soloBlock) + n(s.assistBlock), totalMBBlocks);
  // Also setter/OH blocks
  const totalSimpleBlocks = n(s.blockMonster) + n(s.blockTouch);
  const simpleBlockKill = pct(n(s.blockMonster), totalSimpleBlocks);

  // ── Libero/DS FIVB Passer Rating ──
  const libTotal = n(s.passPerfect) + n(s.passGood) + n(s.passOver) + n(s.passError);
  const libPasserRating = libTotal === 0 ? null
    : round2((n(s.passPerfect) * 3 + n(s.passGood) * 2 + n(s.passOver) * 1) / libTotal);
  const libPassPct = pct(n(s.passPerfect) + n(s.passGood), libTotal);
  const totalDigs = n(s.digHard) + n(s.digFree) + n(s.digTip) + n(s.digMiss);
  const digEff = pct(n(s.digHard) + n(s.digFree) + n(s.digTip), totalDigs);

  // ── Primary metric by position ──
  const pos = s.position;
  let primaryMetric = null, primaryLabel = "", primaryRaw = null;

  if (isSetter(pos)) {
    primaryMetric = settingQuality; primaryLabel = "In-System %";
    primaryRaw = { label: "Exc. Sets", val: settingExcPct };
  } else if (isOHOPP(pos)) {
    primaryMetric = attackSuccPct; primaryLabel = "Attack Eff%";
    primaryRaw = { label: "FIVB Eff", val: attackEff };
  } else if (isMB(pos)) {
    primaryMetric = mbAttPct; primaryLabel = "MB Attack%";
    primaryRaw = { label: "FIVB Eff", val: mbAttEff };
  } else if (isLibDS(pos)) {
    primaryMetric = libPassPct; primaryLabel = "Pass Eff%";
    primaryRaw = { label: "Passer Rtg", val: libPasserRating };
  }

  return {
    // computed
    settingQuality, settingExcPct, totalSets, dumpSucc,
    serveAcc, totalServes,
    attackEff, attackSuccPct, totalOHAttacks, kills, passerRating, passEffPct, totalPasses,
    mbAttEff, mbAttPct, totalMBAttacks, mbKills,
    blockKillRate, totalMBBlocks, simpleBlockKill, totalSimpleBlocks,
    libPasserRating, libPassPct, libTotal, digEff, totalDigs,
    // primary
    primaryMetric, primaryLabel, primaryRaw,
    // totals
    aces: n(s.servesAce), score: n(s.score),
    monsterBlocks: n(s.soloBlock) + n(s.blockMonster),
    totalErrors: n(s.faultDouble) + n(s.faultCatch) + n(s.faultWrongChoice) + attackErrors,
  };
};

// ─── COACHING ENGINE ──────────────────────────────────────────────────────────
const generateFeedback = (analytics, sets) => {
  const fb = [];
  const valid = analytics.filter(a => a.primaryMetric !== null);
  if (!valid.length) return fb;

  const best = valid.reduce((a, b) => a.primaryMetric > b.primaryMetric ? a : b);
  const worst = valid.reduce((a, b) => a.primaryMetric < b.primaryMetric ? a : b);
  const bestIdx = analytics.indexOf(best) + 1;
  const worstIdx = analytics.indexOf(worst) + 1;

  fb.push({ type: "positive", text: `Peak set: Set ${bestIdx} (${sets[bestIdx-1]?.position}) — ${best.primaryMetric}% ${best.primaryLabel}. Use this set as your benchmark for mental execution.` });
  if (best !== worst) fb.push({ type: "warning", text: `Lowest output: Set ${worstIdx} at ${worst.primaryMetric}% ${worst.primaryLabel}. Identify fatigue or tactical breakdown — review rally transitions.` });

  // FIVB passer rating insight
  const passRatings = analytics.filter(a => a.libPasserRating !== null);
  if (passRatings.length) {
    const avg = (passRatings.reduce((s, a) => s + a.libPasserRating, 0) / passRatings.length).toFixed(2);
    const msg = avg >= 2.5 ? `Elite passing performance this match (avg ${avg}/3.0 FIVB rating). Keep running high-tempo offence off your passes.`
      : avg >= 2.0 ? `Solid reception work (avg ${avg}/3.0 FIVB). Target more perfect 3-passes to unlock quicker attack tempos.`
      : `Passing averaged ${avg}/3.0 FIVB — prioritise serve-receive mechanics, especially on jump-float serves.`;
    fb.push({ type: avg >= 2.0 ? "positive" : "warning", text: msg });
  }

  // Attack efficiency
  const attackEffs = analytics.filter(a => a.attackEff !== null || a.mbAttEff !== null);
  if (attackEffs.length) {
    const vals = attackEffs.map(a => a.attackEff ?? a.mbAttEff);
    const avg = (vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2);
    if (parseFloat(avg) >= 0.25) fb.push({ type: "positive", text: `FIVB attack efficiency ${avg} — excellent. Variance in shot selection (cross/line/tool) is working.` });
    else if (parseFloat(avg) < 0.10) fb.push({ type: "warning", text: `FIVB attack efficiency ${avg} — below threshold. Reduce blocked/out errors; add more off-speed roll shots.` });
  }

  // Serve aces
  const totalAces = analytics.reduce((s, a) => s + a.aces, 0);
  if (totalAces >= 4) fb.push({ type: "positive", text: `${totalAces} aces this match — dominant serving. Push aggressive jump-float lines when the score gap is 3+.` });
  else if (totalAces === 0 && analytics.some(a => a.totalServes > 0)) fb.push({ type: "warning", text: `No aces recorded. Consider increasing serving aggression — targeting zones 1 and 5 consistently.` });

  // Setter faults
  const faults = analytics.reduce((s, a) => s + a.totalErrors, 0);
  if (faults >= 5) fb.push({ type: "warning", text: `${faults} technical faults/errors across the match. Focus on hand position at contact and reading the setter's hands earlier.` });

  return fb;
};

// ─── STYLES ───────────────────────────────────────────────────────────────────
const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,400&family=JetBrains+Mono:wght@400;500;600&display=swap');
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{background:#0F172A;color:#F1F5F9;font-family:'Inter',sans-serif;min-height:100vh;-webkit-font-smoothing:antialiased}
  ::-webkit-scrollbar{width:5px;height:5px}::-webkit-scrollbar-track{background:#1E293B}::-webkit-scrollbar-thumb{background:#334155;border-radius:3px}
  .app{min-height:100vh;padding-bottom:80px}
  /* TOPBAR */
  .topbar{background:#1E293Bcc;backdrop-filter:blur(10px);border-bottom:1px solid #334155;padding:12px 20px;display:flex;align-items:center;gap:10px;position:sticky;top:0;z-index:200}
  .topbar-logo{display:flex;align-items:center;gap:8px}
  .topbar-icon{width:30px;height:30px;background:linear-gradient(135deg,#3B82F6,#10B981);border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0}
  .topbar-title{font-size:17px;font-weight:900;letter-spacing:-0.7px;color:#F1F5F9}
  .topbar-title span{color:#3B82F6}
  .topbar-right{margin-left:auto;display:flex;align-items:center;gap:10px}
  .topbar-pill{font-size:10px;font-weight:700;padding:3px 9px;border-radius:20px;letter-spacing:.5px;text-transform:uppercase;background:rgba(59,130,246,.12);color:#60A5FA;border:1px solid rgba(59,130,246,.25)}
  /* LAYOUT */
  .container{max-width:860px;margin:0 auto;padding:20px 14px}
  /* STEPS */
  .steps{display:grid;grid-template-columns:1fr 1fr 1fr;gap:0;margin-bottom:20px;border:1px solid #334155;border-radius:10px;overflow:hidden}
  .step{padding:10px 8px;text-align:center;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.8px;color:#475569;border-right:1px solid #334155;transition:all .25s;background:#1E293B}
  .step:last-child{border-right:none}
  .step.active{color:#60A5FA;background:rgba(59,130,246,.08);border-bottom:2px solid #3B82F6}
  .step.done{color:#34D399;background:rgba(16,185,129,.06)}
  /* CARD */
  .card{background:#1E293B;border:1px solid #334155;border-radius:12px;padding:18px;margin-bottom:14px}
  .card.glow-blue{border-color:rgba(59,130,246,.35);box-shadow:0 0 20px rgba(59,130,246,.07)}
  .card.glow-green{border-color:rgba(16,185,129,.3);box-shadow:0 0 20px rgba(16,185,129,.07)}
  .card-hdr{display:flex;align-items:center;gap:9px;margin-bottom:16px;flex-wrap:wrap}
  .card-ico{width:26px;height:26px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:13px;flex-shrink:0}
  .card-title{font-size:14px;font-weight:700;letter-spacing:-.3px}
  /* BADGES */
  .badge{font-size:9px;font-weight:700;padding:2px 7px;border-radius:10px;letter-spacing:.6px;text-transform:uppercase;white-space:nowrap}
  .b-blue{background:rgba(59,130,246,.14);color:#60A5FA;border:1px solid rgba(59,130,246,.3)}
  .b-green{background:rgba(16,185,129,.14);color:#34D399;border:1px solid rgba(16,185,129,.3)}
  .b-amber{background:rgba(245,158,11,.14);color:#FCD34D;border:1px solid rgba(245,158,11,.3)}
  .b-purple{background:rgba(139,92,246,.14);color:#A78BFA;border:1px solid rgba(139,92,246,.3)}
  .b-red{background:rgba(239,68,68,.12);color:#FCA5A5;border:1px solid rgba(239,68,68,.25)}
  /* GRIDS */
  .g2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}
  .g4{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:7px}
  .g5{display:grid;grid-template-columns:1fr 1fr 1fr 1fr 1fr;gap:6px}
  @media(max-width:520px){.g2{grid-template-columns:1fr}.g3{grid-template-columns:1fr 1fr}.g4{grid-template-columns:1fr 1fr}.g5{grid-template-columns:1fr 1fr 1fr}}
  /* FORM */
  .fl{font-size:10px;font-weight:700;color:#94A3B8;text-transform:uppercase;letter-spacing:.8px;margin-bottom:5px;display:flex;align-items:center;gap:5px}
  .fl-dot{width:5px;height:5px;border-radius:50%;background:#3B82F6;flex-shrink:0}
  .fl-dot.g{background:#10B981}.fl-dot.a{background:#F59E0B}.fl-dot.p{background:#8B5CF6}
  input[type=number],input[type=text],input[type=date],select{width:100%;background:#263248;border:1px solid #334155;color:#F1F5F9;border-radius:7px;padding:9px 10px;font-size:13px;font-family:'Inter',sans-serif;transition:border-color .18s,box-shadow .18s;outline:none;-moz-appearance:textfield}
  input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none}
  input:focus,select:focus{border-color:#3B82F6;box-shadow:0 0 0 3px rgba(59,130,246,.12)}
  input::placeholder{color:#334155}
  select option{background:#1E293B}
  .sl{font-size:10px;color:#475569;margin-bottom:4px;font-weight:600;letter-spacing:.2px}
  .fg{margin-bottom:12px}
  /* DIVIDER */
  .div{position:relative;margin:14px 0 12px}
  .div::before{content:'';display:block;height:1px;background:#263248}
  .div-lbl{position:absolute;top:-7px;left:50%;transform:translateX(-50%);background:#1E293B;padding:0 8px;font-size:9px;color:#475569;text-transform:uppercase;letter-spacing:.9px;white-space:nowrap}
  /* SECTION TAG */
  .stag{display:inline-flex;align-items:center;gap:4px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.8px;padding:3px 8px;border-radius:4px;margin-bottom:10px;margin-top:4px}
  .stag-b{background:rgba(59,130,246,.09);color:#3B82F6;border:1px solid rgba(59,130,246,.2)}
  .stag-g{background:rgba(16,185,129,.09);color:#10B981;border:1px solid rgba(16,185,129,.2)}
  .stag-a{background:rgba(245,158,11,.09);color:#F59E0B;border:1px solid rgba(245,158,11,.2)}
  .stag-p{background:rgba(139,92,246,.09);color:#8B5CF6;border:1px solid rgba(139,92,246,.2)}
  .stag-r{background:rgba(239,68,68,.09);color:#EF4444;border:1px solid rgba(239,68,68,.2)}
  /* POSITION GRID */
  .pos-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-bottom:18px}
  @media(max-width:460px){.pos-grid{grid-template-columns:repeat(2,1fr)}}
  .pos-btn{padding:9px 6px;border-radius:8px;font-size:11px;font-weight:600;cursor:pointer;transition:all .18s;border:1px solid #334155;background:#263248;color:#94A3B8;text-align:center;line-height:1.35;user-select:none}
  .pos-btn:hover{border-color:#475569;color:#F1F5F9}
  .pos-btn.sel-S{border-color:#3B82F6;background:rgba(59,130,246,.13);color:#60A5FA}
  .pos-btn.sel-OH,.pos-btn.sel-OPP{border-color:#F59E0B;background:rgba(245,158,11,.12);color:#FCD34D}
  .pos-btn.sel-MB{border-color:#10B981;background:rgba(16,185,129,.12);color:#34D399}
  .pos-btn.sel-L,.pos-btn.sel-DS{border-color:#8B5CF6;background:rgba(139,92,246,.12);color:#A78BFA}
  /* TABS */
  .tab-row{display:flex;gap:5px;flex-wrap:wrap;margin-bottom:14px}
  .tab{padding:7px 13px;border-radius:7px;font-size:12px;font-weight:600;cursor:pointer;transition:all .18s;border:1px solid #334155;background:#263248;color:#94A3B8;white-space:nowrap;user-select:none;display:flex;align-items:center;gap:5px}
  .tab.active{background:#3B82F6;border-color:#3B82F6;color:#fff;box-shadow:0 0 12px rgba(59,130,246,.3)}
  .tab.done{border-color:#10B981;color:#34D399}
  .tab-pos-dot{width:6px;height:6px;border-radius:50%;background:currentColor;flex-shrink:0}
  /* SET COUNTER */
  .set-counter{display:flex;align-items:center;gap:10px;margin-bottom:6px}
  .set-counter-label{font-size:11px;color:#94A3B8;font-weight:600;min-width:80px}
  .set-counter-track{flex:1;height:6px;background:#263248;border-radius:3px;overflow:hidden}
  .set-counter-fill{height:100%;background:linear-gradient(90deg,#3B82F6,#10B981);border-radius:3px;transition:width .3s ease}
  .set-counter-val{font-size:14px;font-weight:900;color:#60A5FA;font-family:'JetBrains Mono',monospace;min-width:24px;text-align:center}
  /* SLIDER */
  input[type=range]{-webkit-appearance:none;width:100%;height:6px;border-radius:3px;background:linear-gradient(90deg,#3B82F6 var(--val),#263248 var(--val));outline:none;border:none;padding:0;cursor:pointer;box-shadow:none}
  input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;border-radius:50%;background:#3B82F6;border:2px solid #0F172A;box-shadow:0 0 0 3px rgba(59,130,246,.3),0 2px 6px rgba(0,0,0,.4);cursor:pointer;transition:transform .1s}
  input[type=range]::-webkit-slider-thumb:hover{transform:scale(1.15)}
  .set-notch-row{display:flex;justify-content:space-between;padding:0 2px;margin-top:4px}
  .set-notch{font-size:9px;color:#475569;font-family:'JetBrains Mono';cursor:pointer;padding:2px 4px;border-radius:3px;transition:color .15s}
  .set-notch.cur{color:#3B82F6;font-weight:700}
  /* BUTTONS */
  .btn{padding:10px 20px;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;border:none;transition:all .18s;letter-spacing:.2px;display:inline-flex;align-items:center;gap:7px;user-select:none}
  .btn-primary{background:linear-gradient(135deg,#3B82F6,#6366F1);color:#fff;box-shadow:0 3px 12px rgba(59,130,246,.3)}
  .btn-primary:hover{transform:translateY(-1px);box-shadow:0 5px 18px rgba(59,130,246,.4)}
  .btn-success{background:linear-gradient(135deg,#10B981,#059669);color:#fff;box-shadow:0 3px 12px rgba(16,185,129,.3)}
  .btn-success:hover{transform:translateY(-1px)}
  .btn-ghost{background:transparent;color:#94A3B8;border:1px solid #334155}
  .btn-ghost:hover{border-color:#475569;color:#F1F5F9}
  .btn-row{display:flex;gap:8px;flex-wrap:wrap}
  /* ANALYTICS */
  .hero-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px}
  @media(max-width:520px){.hero-grid{grid-template-columns:1fr 1fr}}
  .hero-card{background:#263248;border:1px solid #334155;border-radius:10px;padding:13px 10px;text-align:center;transition:border-color .2s}
  .hero-card:hover{border-color:#475569}
  .hero-val{font-size:26px;font-weight:900;font-family:'JetBrains Mono',monospace;line-height:1.1}
  .hero-sub{font-size:9px;color:#94A3B8;text-transform:uppercase;letter-spacing:.8px;margin-top:3px;font-weight:600}
  .hero-secondary{font-size:10px;margin-top:2px;font-family:'JetBrains Mono'}
  .hv-blue{color:#60A5FA}.hv-green{color:#34D399}.hv-amber{color:#FCD34D}.hv-purple{color:#A78BFA}
  /* PCT BAR */
  .pbar{margin-bottom:10px}
  .pbar-hdr{display:flex;justify-content:space-between;margin-bottom:4px;font-size:11px;font-weight:600}
  .pbar-lbl{color:#94A3B8}
  .pbar-track{height:7px;background:#263248;border-radius:4px;overflow:hidden}
  .pbar-fill{height:100%;border-radius:4px;transition:width .5s ease}
  /* RANKING */
  .rank-item{display:flex;align-items:center;gap:10px;padding:11px 14px;background:#263248;border:1px solid #334155;border-radius:8px;margin-bottom:7px;transition:border-color .2s}
  .rank-item:hover{border-color:#475569}
  .rank-num{width:26px;height:26px;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;flex-shrink:0}
  .r1{background:rgba(245,158,11,.18);color:#F59E0B;border:1px solid rgba(245,158,11,.35)}
  .r2{background:rgba(148,163,184,.12);color:#94A3B8;border:1px solid rgba(148,163,184,.25)}
  .r3{background:rgba(180,120,60,.12);color:#CD7F32;border:1px solid rgba(180,120,60,.25)}
  .rx{background:#1E293B;color:#475569;border:1px solid #263248}
  .rank-info{flex:1;min-width:0}
  .rank-pos{font-size:13px;font-weight:700}
  .rank-meta{font-size:10px;color:#94A3B8;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .rank-pct{font-size:20px;font-weight:900;font-family:'JetBrains Mono';text-align:right;flex-shrink:0}
  .rank-sub{font-size:10px;color:#475569;text-align:right;font-family:'JetBrains Mono'}
  /* FEEDBACK */
  .fb{display:flex;gap:9px;padding:11px 13px;border-radius:8px;margin-bottom:7px;font-size:12px;line-height:1.55}
  .fb-pos{background:rgba(16,185,129,.07);border:1px solid rgba(16,185,129,.22);color:#6EE7B7}
  .fb-warn{background:rgba(245,158,11,.07);border:1px solid rgba(245,158,11,.22);color:#FCD34D}
  /* TABLE */
  .stat-table{width:100%;border-collapse:collapse;font-size:11px}
  .stat-table th{background:#263248;color:#94A3B8;font-weight:700;padding:7px 9px;text-align:left;border-bottom:1px solid #334155;text-transform:uppercase;font-size:9px;letter-spacing:.5px;white-space:nowrap}
  .stat-table td{padding:7px 9px;border-bottom:1px solid #1E293B;color:#E2E8F0;white-space:nowrap}
  .stat-table tr:last-child td{border-bottom:none}
  .stat-table tr:hover td{background:rgba(255,255,255,.02)}
  /* FIVB DISPLAY */
  .fivb-gauge{display:flex;align-items:center;gap:8px;padding:8px 12px;background:#263248;border-radius:7px;margin:6px 0 10px}
  .fivb-val{font-size:22px;font-weight:900;font-family:'JetBrains Mono';flex-shrink:0}
  .fivb-bar-wrap{flex:1}
  .fivb-bar-track{height:6px;background:#334155;border-radius:3px;overflow:hidden;margin-top:4px}
  .fivb-bar-fill{height:100%;border-radius:3px;transition:width .5s}
  .fivb-label{font-size:9px;color:#94A3B8;text-transform:uppercase;letter-spacing:.7px;font-weight:700}
  /* MISC */
  .empty-state{text-align:center;padding:30px;color:#475569;font-size:13px}
  .sec-hdr{font-size:11px;font-weight:700;color:#94A3B8;text-transform:uppercase;letter-spacing:.8px;margin:18px 0 10px;display:flex;align-items:center;gap:8px}
  .sec-hdr::after{content:'';flex:1;height:1px;background:#263248}
  .hero-banner{background:linear-gradient(135deg,rgba(59,130,246,.09),rgba(16,185,129,.05));border:1px solid rgba(59,130,246,.2);border-radius:12px;padding:18px;margin-bottom:18px;text-align:center}
  .hero-banner h1{font-size:20px;font-weight:900;letter-spacing:-1px}
  .hero-banner h1 span{color:#3B82F6}
  .hero-banner p{font-size:11px;color:#94A3B8;margin-top:4px}
  .pip-row{display:flex;gap:3px;margin-bottom:3px;flex-wrap:wrap}
  .pip{width:7px;height:7px;border-radius:50%;background:#263248;transition:background .2s;flex-shrink:0}
  .pip.done-pip{background:#10B981}.pip.active-pip{background:#3B82F6}
  .prog-text{font-size:10px;color:#475569;margin-bottom:12px}
  .info-row{display:flex;align-items:center;gap:8px;margin-bottom:14px;flex-wrap:wrap}
  .info-chip{padding:5px 11px;border-radius:20px;font-size:11px;font-weight:600;background:rgba(59,130,246,.1);color:#60A5FA;border:1px solid rgba(59,130,246,.2)}
  .fault-row{display:grid;grid-template-columns:1fr 1fr 1fr;gap:7px;padding:10px;background:#0F172A;border-radius:8px;border:1px solid rgba(239,68,68,.15)}
  .page-in{animation:pi .25s ease}
  @keyframes pi{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
  .scroll-tabs{overflow-x:auto;padding-bottom:4px;-webkit-overflow-scrolling:touch}
  .scroll-tabs::-webkit-scrollbar{height:3px}
`;

// ─── TINY HELPERS ─────────────────────────────────────────────────────────────
const Pbar = ({ label, value, color = "blue", note }) => {
  const c = { blue: T.blue, green: T.green, amber: T.amber, purple: T.purple, red: T.red }[color] ?? T.blue;
  return (
    <div className="pbar">
      <div className="pbar-hdr">
        <span className="pbar-lbl">{label}</span>
        <span style={{ color: value === null ? T.textMuted : c, fontFamily: "'JetBrains Mono'" }}>
          {value === null ? "N/A" : `${value}%`}
          {note && <span style={{ color: T.textMuted, marginLeft: 6, fontSize: 10 }}>{note}</span>}
        </span>
      </div>
      <div className="pbar-track">
        <div className="pbar-fill" style={{ width: `${value ?? 0}%`, background: `linear-gradient(90deg,${c}99,${c})` }} />
      </div>
    </div>
  );
};

const FivbGauge = ({ label, value, max = 3, color = "#60A5FA" }) => (
  <div className="fivb-gauge">
    <div>
      <div className="fivb-label">{label}</div>
      <div className="fivb-bar-track" style={{ width: 80 }}>
        <div className="fivb-bar-fill" style={{ width: `${((value ?? 0) / max) * 100}%`, background: color }} />
      </div>
    </div>
    <div className="fivb-val" style={{ color }}>{value !== null ? value : "—"}</div>
    <div style={{ fontSize: 10, color: T.textMuted }}>/ {max}.0</div>
  </div>
);

const N = ({ label, field, s, setIdx, update, placeholder = "0" }) => (
  <div className="fg">
    {label && <div className="sl">{label}</div>}
    <input type="number" min="0" value={s[field]}
      onChange={e => update(setIdx, field, e.target.value)} placeholder={placeholder} />
  </div>
);

// ─── MAIN ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [step, setStep] = useState(0);
  const [playerName, setPlayerName] = useState("");
  const [matchDate, setMatchDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [numSets, setNumSets] = useState(3);
  const [activeSet, setActiveSet] = useState(0);
  const [setsData, setSetsData] = useState(() => Array.from({ length: 10 }, defaultSetData));

  const update = useCallback((idx, field, val) => {
    setSetsData(prev => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: val };
      return next;
    });
  }, []);

  const currentSets = setsData.slice(0, numSets);
  const analytics = useMemo(() => currentSets.map(calcSetAnalytics), [currentSets]);
  const feedback = useMemo(() => generateFeedback(analytics, currentSets), [analytics, currentSets]);

  const rankedSets = useMemo(() =>
    [...analytics].map((a, i) => ({ ...a, setNum: i + 1 }))
      .sort((a, b) => (b.primaryMetric ?? -Infinity) - (a.primaryMetric ?? -Infinity)),
    [analytics]);

  const totalAces = analytics.reduce((s, a) => s + a.aces, 0);
  const totalMonsters = analytics.reduce((s, a) => s + a.monsterBlocks, 0);
  const totalScore = analytics.reduce((s, a) => s + a.score, 0);
  const totalErrors = analytics.reduce((s, a) => s + a.totalErrors, 0);

  const isSetDone = (i) => currentSets[i]?.position !== "";
  const sliderPct = `${((numSets - 1) / 9) * 100}%`;

  const posClass = (pos) => {
    if (!pos) return "";
    const k = POS_SHORT[pos] ?? "";
    return `sel-${k}`;
  };

  // ── SET FORM ────────────────────────────────────────────────────────────────
  const renderSetForm = (si) => {
    const s = currentSets[si];
    const p = s.position;
    if (!p) return <div className="empty-state">👆 Select a position to reveal tracking fields</div>;

    const Upd = (field, val) => update(si, field, val);
    const I = (field, label) => <N label={label} field={field} s={s} setIdx={si} update={update} />;

    const libDS = isLibDS(p), ohOpp = isOHOPP(p), setter = isSetter(p), mb = isMB(p);

    return (
      <div className="page-in">
        {/* ── STANDARD: Score + Serves ── */}
        {!libDS && (<>
          <div className="stag stag-b">⚡ Standard</div>
          <div className="g2">
            <div className="fg"><div className="fl"><span className="fl-dot" />Points Scored</div>
              <input type="number" min="0" value={s.score} onChange={e => Upd("score", e.target.value)} placeholder="0" /></div>
            <div />
          </div>
          <div className="div"><span className="div-lbl">Serves</span></div>
          <div className="g4">
            {I("servesIn", "✓ In")}
            {I("servesAce", "⚡ Ace")}
            {I("servesOut", "Out")}
            {I("servesNet", "Net")}
          </div>
        </>)}

        {/* ── SETTER ── */}
        {setter && (<>
          <div className="div"><span className="div-lbl">Setting Quality</span></div>
          <div className="stag stag-b">In-System Quality</div>
          <div className="g3">
            {I("setsExcellent", "🎯 Excellent (1v1)")}
            {I("setsPositive", "✓ Positive (2-block)")}
            {I("setsPoor", "⚠ Poor / OOS")}
          </div>
          <div className="div"><span className="div-lbl">Setting Faults</span></div>
          <div className="fault-row">
            {I("faultDouble", "✋ Double Contact")}
            {I("faultCatch", "🤲 Catch / Lift")}
            {I("faultWrongChoice", "❌ Wrong Choice")}
          </div>
          <div className="div"><span className="div-lbl">Dumps / Tips</span></div>
          <div className="stag stag-a">Dump Tracking (v2)</div>
          <div className="g4">
            {I("dumpsPoint", "✓ In / Point")}
            {I("dumpsError", "× Out / Error")}
            {I("dumpsBlocked", "🛡 Blocked")}
            {I("dumpsAlive", "↩ Kept Alive")}
          </div>
          <div className="div"><span className="div-lbl">Net Play</span></div>
          <div className="g2">
            {I("joutsWon", "✊ Jousts Won")}
            {I("joutsLost", "💔 Jousts Lost")}
          </div>
          <div className="div"><span className="div-lbl">Blocking</span></div>
          <div className="g2">
            {I("blockMonster", "🔥 Monster Block")}
            {I("blockTouch", "👋 Touch / Deflect")}
          </div>
        </>)}

        {/* ── OH / OPP ── */}
        {ohOpp && (<>
          <div className="div"><span className="div-lbl">Attacking Mechanics</span></div>
          <div className="stag stag-a">Spike Outcomes</div>
          <div className="g4">
            {I("hardSpikesIn", "✓ Hard In")}
            {I("spikesOut", "× Out / Error")}
            {I("spikesBlocked", "🛡 Blocked")}
            {I("spikesBCovered", "↩ Blk-Covered")}
          </div>
          <div className="div"><span className="div-lbl">Offensive Variance</span></div>
          <div className="stag stag-b">Shot Distribution</div>
          <div className="g5">
            {I("crossKills", "↗ Cross Kill")}
            {I("lineKills", "→ Line Kill")}
            {I("tooling", "🔧 Tool Block")}
            {I("rollsIn", "🎯 Roll/Tip In")}
            {I("tipsCovered", "↩ Tip Covered")}
          </div>
          <div className="div"><span className="div-lbl">Serve Reception Quality</span></div>
          <div className="stag stag-g">FIVB 0–3 Pass Scale</div>
          <div className="g4">
            {I("pass3", "3️⃣ Perfect (3)")}
            {I("pass2", "2️⃣ Good (2)")}
            {I("pass1", "1️⃣ OOS (1)")}
            {I("passShank", "0️⃣ Shank")}
          </div>
          <div className="div"><span className="div-lbl">Blocking</span></div>
          <div className="g2">
            {I("blockMonster", "🔥 Monster")}
            {I("blockTouch", "👋 Touch")}
          </div>
        </>)}

        {/* ── MB ── */}
        {mb && (<>
          <div className="div"><span className="div-lbl">Attack Variations</span></div>
          <div className="stag stag-a">Quick Attacks</div>
          <div className="g5">
            {I("quickTempo", "⚡ 1-Tempo A")}
            {I("bQuick", "⚡ B-Quick")}
            {I("slideKills", "↗ Slide Kill")}
            {I("backQuick", "← Back Quick")}
            {I("mbAttBlocked", "🛡 Att. Blocked")}
          </div>
          <div className="div"><span className="div-lbl">Blocking Metrics</span></div>
          <div className="stag stag-g">Advanced Block Tracking</div>
          <div className="g5">
            {I("soloBlock", "💥 Solo Monster")}
            {I("assistBlock", "🤝 Assist Block")}
            {I("blockDeflect", "👋 Deflect/Touch")}
            {I("toolAllowed", "⚠ Tool Allowed")}
            {I("blockError", "❌ Block Error")}
          </div>
        </>)}

        {/* ── LIBERO / DS ── */}
        {libDS && (<>
          <div className="stag stag-p">🛡 Defense Panel</div>
          <div className="div"><span className="div-lbl">Passing Quality (FIVB)</span></div>
          <div className="g4">
            {I("passPerfect", "⭐ Perfect")}
            {I("passGood", "✓ Good")}
            {I("passOver", "↑ Over-pass")}
            {I("passError", "❌ Error")}
          </div>
          <div className="div"><span className="div-lbl">Digging & Defense</span></div>
          <div className="g4">
            {I("digHard", "💪 Hard-Drive Dig")}
            {I("digFree", "✓ Free Ball")}
            {I("digTip", "🎯 Tip Pickup")}
            {I("digMiss", "❌ Def. Miss")}
          </div>
          <div className="div"><span className="div-lbl">Transition Play</span></div>
          <div className="g2">
            {I("transGood", "✓ Good 2nd Set")}
            {I("transBad", "× Bad / OOS Set")}
          </div>
        </>)}

        {/* Covers — universal */}
        <div className="div"><span className="div-lbl">Covers</span></div>
        <div className="g2">
          {I("coversGood", "✓ Good Cover")}
          {I("coversBad", "× Bad Cover")}
        </div>
      </div>
    );
  };

  // ── ANALYTICS CARD PER SET ──────────────────────────────────────────────────
  const renderSetAnalyticsCard = (a, i) => {
    const s = currentSets[i];
    if (!s.position) return null;
    const posColor = POS_COLOR[s.position] ?? T.blue;
    const libDS = isLibDS(s.position), ohOpp = isOHOPP(s.position);
    const setter = isSetter(s.position), mb = isMB(s.position);

    return (
      <div key={i} className="card" style={{ borderColor: `${posColor}33`, marginBottom: 12 }}>
        <div className="card-hdr">
          <div className="card-ico" style={{ background: `${posColor}18`, color: posColor, fontFamily: "'JetBrains Mono'", fontWeight: 800 }}>{i + 1}</div>
          <div className="card-title">Set {i + 1}</div>
          <span className="badge" style={{ background: `${posColor}18`, color: posColor, border: `1px solid ${posColor}40`, marginLeft: 6 }}>{s.position}</span>
          {a.score > 0 && <span style={{ marginLeft: "auto", fontSize: 14, fontWeight: 800, color: posColor, fontFamily: "'JetBrains Mono'" }}>{a.score}pts</span>}
        </div>

        {setter && (<>
          <Pbar label="In-System Set %" value={a.settingQuality} color="blue" />
          <Pbar label="Excellent Sets %" value={a.settingExcPct} color="blue" note="(1v1 block)" />
          {a.totalSets > 0 && <Pbar label="Dump Success %" value={a.dumpSucc} color="amber" />}
          {a.serveAcc !== null && <Pbar label="Serve Accuracy %" value={a.serveAcc} color="green" />}
          {a.simpleBlockKill !== null && <Pbar label="Block Kill Rate %" value={a.simpleBlockKill} color="purple" />}
        </>)}

        {ohOpp && (<>
          <Pbar label="Attack Success %" value={a.attackSuccPct} color="amber" />
          {a.attackEff !== null && (
            <div className="fivb-gauge" style={{ borderColor: "rgba(245,158,11,.2)" }}>
              <div>
                <div style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".7px", color: T.textMuted }}>FIVB Attack Efficiency</div>
                <div style={{ fontSize: 9, color: T.textMuted, marginTop: 2 }}>Range: -1.0 (worst) → +1.0 (perfect)</div>
                <div className="fivb-bar-track" style={{ width: 100, marginTop: 4 }}>
                  <div className="fivb-bar-fill" style={{ width: `${((a.attackEff + 1) / 2) * 100}%`, background: a.attackEff >= 0.25 ? T.green : a.attackEff >= 0.1 ? T.amber : T.red }} />
                </div>
              </div>
              <div className="fivb-val" style={{ color: a.attackEff >= 0.25 ? T.greenGlow : a.attackEff >= 0.1 ? T.amberGlow : T.red }}>{a.attackEff}</div>
            </div>
          )}
          {a.passerRating !== null && <FivbGauge label="FIVB Passer Rating (OH Reception)" value={a.passerRating} max={3} color={a.passerRating >= 2.5 ? T.greenGlow : a.passerRating >= 2 ? T.amberGlow : T.red} />}
          <Pbar label="Pass Efficiency %" value={a.passEffPct} color="green" />
          {a.serveAcc !== null && <Pbar label="Serve Accuracy %" value={a.serveAcc} color="blue" />}
          {a.simpleBlockKill !== null && <Pbar label="Block Kill Rate %" value={a.simpleBlockKill} color="purple" />}
        </>)}

        {mb && (<>
          <Pbar label="MB Attack Success %" value={a.mbAttPct} color="amber" />
          {a.mbAttEff !== null && (
            <div className="fivb-gauge" style={{ borderColor: "rgba(16,185,129,.2)" }}>
              <div>
                <div style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".7px", color: T.textMuted }}>FIVB MB Attack Efficiency</div>
                <div className="fivb-bar-track" style={{ width: 100, marginTop: 4 }}>
                  <div className="fivb-bar-fill" style={{ width: `${((a.mbAttEff + 1) / 2) * 100}%`, background: a.mbAttEff >= 0.3 ? T.green : a.mbAttEff >= 0.15 ? T.amber : T.red }} />
                </div>
              </div>
              <div className="fivb-val" style={{ color: a.mbAttEff >= 0.3 ? T.greenGlow : a.mbAttEff >= 0.15 ? T.amberGlow : T.red }}>{a.mbAttEff}</div>
            </div>
          )}
          <Pbar label="Block Kill Rate %" value={a.blockKillRate} color="green" />
          {a.serveAcc !== null && <Pbar label="Serve Accuracy %" value={a.serveAcc} color="blue" />}
        </>)}

        {libDS && (<>
          {a.libPasserRating !== null && <FivbGauge label="FIVB Passer Rating" value={a.libPasserRating} max={3} color={a.libPasserRating >= 2.5 ? T.greenGlow : a.libPasserRating >= 2 ? T.amberGlow : T.red} />}
          <Pbar label="Pass Efficiency %" value={a.libPassPct} color="purple" />
          <Pbar label="Dig Efficiency %" value={a.digEff} color="green" />
        </>)}
      </div>
    );
  };

  // ── EXPORT HTML/PDF ──────────────────────────────────────────────────────────
  const exportReport = () => {
    const rows = analytics.map((a, i) => {
      const s = currentSets[i];
      const fivbEff = a.attackEff ?? a.mbAttEff ?? a.libPasserRating;
      const fivbLabel = isOHOPP(s.position) || isMB(s.position) ? "Att.Eff" : isLibDS(s.position) ? "Pass Rtg" : "—";
      return `<tr>
        <td><b>S${i + 1}</b></td><td>${s.position || "—"}</td><td>${a.score || "—"}</td>
        <td>${a.serveAcc !== null ? a.serveAcc + "%" : "—"}</td>
        <td>${a.attackSuccPct ?? a.mbAttPct ?? "—"}${(a.attackSuccPct ?? a.mbAttPct) !== null && (a.attackSuccPct ?? a.mbAttPct) !== undefined ? "%" : ""}</td>
        <td>${a.settingQuality !== null ? a.settingQuality + "%" : "—"}</td>
        <td>${a.libPassPct ?? a.passEffPct ?? "—"}${(a.libPassPct ?? a.passEffPct) !== null ? "%" : ""}</td>
        <td>${a.blockKillRate ?? a.simpleBlockKill ?? "—"}${(a.blockKillRate ?? a.simpleBlockKill) !== null ? "%" : ""}</td>
        <td>${fivbEff !== null && fivbEff !== undefined ? fivbEff : "—"} <small style='color:#666'>${fivbLabel}</small></td>
        <td>${a.aces}</td><td>${a.monsterBlocks}</td>
      </tr>`;
    }).join("");

    const rankRows = rankedSets.map((r, i) => {
      const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : (i + 1) + ".";
      return `<div style='display:flex;align-items:center;gap:12px;padding:8px 12px;background:#1a2535;border:1px solid #2D3748;border-radius:6px;margin-bottom:6px'>
        <span style='font-size:16px'>${medal}</span>
        <div style='flex:1'><b>Set ${r.setNum}</b> — ${currentSets[r.setNum - 1]?.position}<br><span style='font-size:11px;color:#666'>${r.primaryLabel}</span></div>
        <div style='font-size:20px;font-weight:900;color:#60A5FA;font-family:monospace'>${r.primaryMetric !== null ? r.primaryMetric + "%" : "N/A"}</div>
        ${r.primaryRaw?.val !== null && r.primaryRaw?.val !== undefined ? `<div style='font-size:11px;color:#888;font-family:monospace'>${r.primaryRaw.label}: ${r.primaryRaw.val}</div>` : ""}
      </div>`;
    }).join("");

    const fbHTML = feedback.map(f => `<div style='padding:9px 12px;margin:5px 0;border-radius:6px;font-size:12px;${f.type === "positive" ? "background:#0d2d1f;color:#34D399;border:1px solid #10b98144" : "background:#2d1f0d;color:#FCD34D;border:1px solid #f59e0b44"}'>${f.type === "positive" ? "✅" : "⚠️"} ${f.text}</div>`).join("");

    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Volleyball Stats — ${playerName}</title>
    <style>body{font-family:Arial,sans-serif;background:#0F172A;color:#E2E8F0;padding:28px;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    h1{color:#3B82F6;font-size:22px;margin:0}h2{color:#94A3B8;font-size:12px;font-weight:400;margin:3px 0 20px}
    .hb{border-bottom:2px solid #3B82F6;padding-bottom:14px;margin-bottom:20px}
    .totals{display:flex;gap:12px;margin-bottom:20px}.tb{flex:1;background:#1E293B;border:1px solid #334155;border-radius:8px;padding:11px;text-align:center}
    .tv{font-size:26px;font-weight:900;font-family:monospace}.tl{font-size:9px;color:#94A3B8;text-transform:uppercase;letter-spacing:.8px;margin-top:3px}
    table{width:100%;border-collapse:collapse;margin-bottom:20px;font-size:11px}
    th{background:#1E293B;color:#94A3B8;padding:7px 9px;text-align:left;border-bottom:1px solid #334155;text-transform:uppercase;font-size:9px;letter-spacing:.5px}
    td{padding:7px 9px;border-bottom:1px solid #1E293B;color:#E2E8F0}
    h3{color:#60A5FA;font-size:13px;margin:18px 0 8px;text-transform:uppercase;letter-spacing:.7px;border-left:3px solid #3B82F6;padding-left:9px}
    .footer{margin-top:28px;padding-top:14px;border-top:1px solid #334155;font-size:9px;color:#475569;display:flex;justify-content:space-between}
    @media print{body{background:#0F172A!important}}</style></head><body>
    <div class="hb"><h1>🏐 Volleyball Match Analytics Report</h1>
    <h2>${playerName} &nbsp;|&nbsp; ${matchDate} &nbsp;|&nbsp; ${numSets} Sets &nbsp;|&nbsp; VolleyStat Pro v2</h2></div>
    <div class="totals">
      <div class="tb"><div class="tv" style="color:#60A5FA">${totalScore}</div><div class="tl">Total Score</div></div>
      <div class="tb"><div class="tv" style="color:#FCD34D">${totalAces}</div><div class="tl">Aces</div></div>
      <div class="tb"><div class="tv" style="color:#34D399">${totalMonsters}</div><div class="tl">Monster Blocks</div></div>
      <div class="tb"><div class="tv" style="color:#FCA5A5">${totalErrors}</div><div class="tl">Total Errors</div></div>
    </div>
    <h3>Per-Set Statistics</h3>
    <table><tr><th>Set</th><th>Position</th><th>Pts</th><th>Serve%</th><th>Attack%</th><th>Setting%</th><th>Reception%</th><th>Block Kill%</th><th>FIVB Metric</th><th>Aces</th><th>Monsters</th></tr>${rows}</table>
    <h3>Set Rankings — Primary Skill (Best to Worst)</h3>${rankRows}
    <h3>Coaching Insights</h3>${fbHTML}
    <div class="footer"><span>Generated by VolleyStat Pro v2 · Deep-Dive Analytics</span><span>${new Date().toLocaleString()}</span></div>
    </body></html>`;

    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Volleyball Match Stats - ${playerName || "Player"}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── RENDER ───────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{styles}</style>
      <div className="app">
        {/* TOPBAR */}
        <div className="topbar">
          <div className="topbar-logo">
            <div className="topbar-icon">🏐</div>
            <div className="topbar-title">Volley<span>Stat</span> <span style={{ color: T.textMuted, fontWeight: 400, fontSize: 13 }}>Pro</span></div>
          </div>
          <div className="topbar-right">
            {playerName && <div className="topbar-pill">👤 {playerName}</div>}
            <div className="topbar-pill" style={{ background: "rgba(16,185,129,.1)", color: T.greenGlow, borderColor: "rgba(16,185,129,.25)" }}>v2 · Deep-Dive</div>
          </div>
        </div>

        <div className="container">
          {/* STEPS */}
          <div className="steps">
            {["① Setup", "② Track Sets", "③ Analytics"].map((l, i) => (
              <div key={i} className={`step ${step === i ? "active" : step > i ? "done" : ""}`}>
                {step > i ? "✓ " : ""}{l}
              </div>
            ))}
          </div>

          {/* ═══════════════ STEP 0: SETUP ═══════════════ */}
          {step === 0 && (
            <div className="page-in">
              <div className="hero-banner">
                <h1>🏐 Match <span>Setup</span></h1>
                <p>Configure your session · Deep-dive tracking across up to 10 sets</p>
              </div>

              <div className="card glow-blue">
                <div className="card-hdr">
                  <div className="card-ico" style={{ background: T.blueDim, color: T.blue }}>👤</div>
                  <div className="card-title">Player Information</div>
                </div>
                <div className="g2">
                  <div className="fg">
                    <div className="fl"><span className="fl-dot" />Player Name</div>
                    <input type="text" value={playerName} onChange={e => setPlayerName(e.target.value)} placeholder="e.g. Jordan Nakamura" />
                  </div>
                  <div className="fg">
                    <div className="fl"><span className="fl-dot g" />Match Date</div>
                    <input type="date" value={matchDate} onChange={e => setMatchDate(e.target.value)} />
                  </div>
                </div>
              </div>

              <div className="card glow-blue">
                <div className="card-hdr">
                  <div className="card-ico" style={{ background: T.greenDim, color: T.green }}>🎯</div>
                  <div className="card-title">Sets Played</div>
                  <span className="badge b-blue" style={{ marginLeft: "auto" }}>{numSets} {numSets === 1 ? "Set" : "Sets"}</span>
                </div>

                {/* Slider */}
                <div className="fg">
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <div className="fl"><span className="fl-dot a" />Number of Sets (1–10)</div>
                    <div style={{ fontSize: 22, fontWeight: 900, color: T.blueGlow, fontFamily: "'JetBrains Mono'" }}>{numSets}</div>
                  </div>
                  <input type="range" min="1" max="10" value={numSets}
                    style={{ "--val": sliderPct }}
                    onChange={e => setNumSets(parseInt(e.target.value))} />
                  <div className="set-notch-row">
                    {[1,2,3,4,5,6,7,8,9,10].map(n => (
                      <span key={n} className={`set-notch ${numSets === n ? "cur" : ""}`}
                        onClick={() => setNumSets(n)}>{n}</span>
                    ))}
                  </div>
                </div>

                {/* Pip progress */}
                <div className="set-counter" style={{ marginTop: 12 }}>
                  <span className="set-counter-label">Match scale</span>
                  <div className="set-counter-track">
                    <div className="set-counter-fill" style={{ width: `${(numSets / 10) * 100}%` }} />
                  </div>
                  <span className="set-counter-val">{numSets}/10</span>
                </div>

                <div style={{ fontSize: 11, color: T.textMuted, marginTop: 4 }}>
                  {numSets <= 3 ? "📋 Standard match format" : numSets <= 5 ? "🏆 Extended match format" : "🔥 Marathon match format"}
                  {numSets > 5 ? ` · ${numSets} sets of granular tracking enabled` : ""}
                </div>
              </div>

              <div className="btn-row" style={{ justifyContent: "flex-end" }}>
                <button className="btn btn-primary"
                  onClick={() => { if (playerName.trim()) { setStep(1); setActiveSet(0); } }}
                  style={{ opacity: playerName.trim() ? 1 : 0.45 }}>
                  Start Tracking Sets →
                </button>
              </div>
              {!playerName.trim() && <p style={{ textAlign: "right", fontSize: 11, color: T.red, marginTop: 5 }}>Enter player name to continue</p>}
            </div>
          )}

          {/* ═══════════════ STEP 1: DATA ENTRY ═══════════════ */}
          {step === 1 && (
            <div className="page-in">
              <div className="info-row">
                <div className="info-chip">👤 {playerName}</div>
                <div className="info-chip" style={{ background: T.greenDim, color: T.greenGlow, borderColor: "rgba(16,185,129,.2)" }}>📅 {matchDate}</div>
                <div className="info-chip" style={{ background: T.amberDim, color: T.amberGlow, borderColor: "rgba(245,158,11,.2)" }}>🎯 {numSets} sets</div>
              </div>

              {/* Pip progress */}
              <div className="pip-row">
                {currentSets.map((_, i) => (
                  <div key={i} className={`pip ${i < activeSet ? "done-pip" : i === activeSet ? "active-pip" : ""}`} />
                ))}
              </div>
              <div className="prog-text">{currentSets.filter((_, i) => isSetDone(i)).length}/{numSets} sets configured</div>

              {/* Scrollable set tabs for 7–10 sets */}
              <div className="scroll-tabs">
                <div className="tab-row" style={{ minWidth: numSets > 6 ? numSets * 70 + "px" : "auto" }}>
                  {currentSets.map((sd, i) => {
                    const done = isSetDone(i);
                    const posColor = done ? (POS_COLOR[sd.position] ?? T.blue) : null;
                    return (
                      <button key={i}
                        className={`tab ${activeSet === i ? "active" : done ? "done" : ""}`}
                        style={activeSet === i ? {} : done ? { borderColor: `${posColor}55`, color: posColor } : {}}
                        onClick={() => setActiveSet(i)}>
                        {done && activeSet !== i && <span className="tab-pos-dot" style={{ background: posColor }} />}
                        S{i + 1}
                        {done && activeSet !== i && <span style={{ fontSize: 9, opacity: .75 }}>{POS_SHORT[sd.position]}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Form card */}
              <div className="card" style={{
                borderColor: currentSets[activeSet]?.position
                  ? `${POS_COLOR[currentSets[activeSet].position] ?? T.blue}44`
                  : T.border
              }}>
                <div className="card-hdr">
                  <div className="card-ico" style={{ background: T.blueDim, color: T.blue, fontFamily: "'JetBrains Mono'", fontWeight: 800 }}>
                    {activeSet + 1}
                  </div>
                  <div className="card-title">Set {activeSet + 1} — Stat Entry</div>
                  {currentSets[activeSet]?.position && (
                    <span className="badge" style={{
                      marginLeft: 8,
                      background: `${POS_COLOR[currentSets[activeSet].position]}18`,
                      color: POS_COLOR[currentSets[activeSet].position],
                      border: `1px solid ${POS_COLOR[currentSets[activeSet].position]}40`
                    }}>
                      {currentSets[activeSet].position}
                    </span>
                  )}
                </div>

                {/* Position selector */}
                <div className="fl" style={{ marginBottom: 8 }}><span className="fl-dot" />Position / Role for Set {activeSet + 1}</div>
                <div className="pos-grid">
                  {POSITIONS.map(p => (
                    <button key={p}
                      className={`pos-btn ${currentSets[activeSet].position === p ? posClass(p) : ""}`}
                      onClick={() => update(activeSet, "position", p)}>
                      {p}
                    </button>
                  ))}
                </div>

                {renderSetForm(activeSet)}
              </div>

              {/* Navigation */}
              <div className="btn-row" style={{ justifyContent: "space-between" }}>
                <button className="btn btn-ghost" onClick={() => {
                  if (activeSet > 0) setActiveSet(a => a - 1);
                  else setStep(0);
                }}>
                  ← {activeSet === 0 ? "Back" : `Set ${activeSet}`}
                </button>
                <div className="btn-row">
                  {activeSet < numSets - 1 && (
                    <button className="btn btn-primary" onClick={() => setActiveSet(a => a + 1)}>
                      Set {activeSet + 2} →
                    </button>
                  )}
                  <button className="btn btn-success" onClick={() => setStep(2)}>
                    ⚡ Generate Report
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════ STEP 2: ANALYTICS ═══════════════ */}
          {step === 2 && (
            <div className="page-in">
              <div className="hero-banner" style={{ background: "linear-gradient(135deg,rgba(16,185,129,.09),rgba(59,130,246,.06))" }}>
                <h1>📊 Match <span>Analytics</span></h1>
                <p>{playerName} · {matchDate} · {numSets} Sets · VolleyStat Pro v2</p>
              </div>

              {/* Hero totals */}
              <div className="sec-hdr">Match Totals</div>
              <div className="hero-grid">
                <div className="hero-card">
                  <div className="hero-val hv-blue">{totalScore}</div>
                  <div className="hero-sub">Total Points</div>
                </div>
                <div className="hero-card">
                  <div className="hero-val hv-amber">{totalAces}</div>
                  <div className="hero-sub">Aces</div>
                </div>
                <div className="hero-card">
                  <div className="hero-val hv-green">{totalMonsters}</div>
                  <div className="hero-sub">Monster Blocks</div>
                </div>
                <div className="hero-card">
                  <div className="hero-val" style={{ color: totalErrors > 5 ? T.red : T.textSecondary }}>{totalErrors}</div>
                  <div className="hero-sub">Total Errors</div>
                </div>
              </div>

              {/* Per-set cards */}
              <div className="sec-hdr">Per-Set Analytics</div>
              {analytics.map((a, i) => renderSetAnalyticsCard(a, i))}

              {/* Rankings */}
              <div className="sec-hdr" style={{ marginTop: 22 }}>Set Rankings · Primary Skill</div>
              <div className="card">
                {rankedSets.map((r, i) => {
                  const cls = i === 0 ? "r1" : i === 1 ? "r2" : i === 2 ? "r3" : "rx";
                  const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1;
                  const posColor = POS_COLOR[currentSets[r.setNum - 1]?.position] ?? T.blue;
                  return (
                    <div key={r.setNum} className="rank-item">
                      <div className={`rank-num ${cls}`}>{medal}</div>
                      <div className="rank-info">
                        <div className="rank-pos">
                          Set {r.setNum}
                          <span style={{ fontSize: 10, fontWeight: 400, color: T.textMuted, marginLeft: 6 }}>
                            {currentSets[r.setNum - 1]?.position}
                          </span>
                        </div>
                        <div className="rank-meta">{r.primaryLabel}
                          {r.primaryRaw?.val !== null && r.primaryRaw?.val !== undefined &&
                            <span style={{ marginLeft: 6 }}>· {r.primaryRaw.label}: <span style={{ color: T.blueGlow, fontFamily: "'JetBrains Mono'" }}>{r.primaryRaw.val}</span></span>}
                        </div>
                      </div>
                      <div>
                        <div className="rank-pct" style={{ color: posColor }}>
                          {r.primaryMetric !== null ? `${r.primaryMetric}%` : <span className="rank-pct na">N/A</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Coaching */}
              <div className="sec-hdr" style={{ marginTop: 22 }}>Coaching Insights</div>
              <div className="card">
                {feedback.length === 0
                  ? <div className="empty-state">Not enough data for feedback</div>
                  : feedback.map((f, i) => (
                    <div key={i} className={`fb fb-${f.type === "positive" ? "pos" : "warn"}`}>
                      <span style={{ flexShrink: 0, fontSize: 14 }}>{f.type === "positive" ? "✅" : "⚠️"}</span>
                      <span>{f.text}</span>
                    </div>
                  ))}
              </div>

              {/* Full stats table */}
              <div className="sec-hdr" style={{ marginTop: 22 }}>Full Stats Table</div>
              <div className="card" style={{ overflowX: "auto" }}>
                <table className="stat-table">
                  <thead>
                    <tr>
                      <th>Set</th><th>Position</th><th>Pts</th>
                      <th>Serve%</th><th>Attack%</th><th>Setting%</th><th>Reception%</th>
                      <th>Block Kill%</th><th>FIVB Eff/Rating</th><th>Aces</th><th>Monsters</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.map((a, i) => {
                      const s = currentSets[i];
                      const fivb = a.attackEff ?? a.mbAttEff ?? a.libPasserRating;
                      const posColor = POS_COLOR[s.position] ?? T.textSecondary;
                      return (
                        <tr key={i}>
                          <td style={{ fontWeight: 700 }}>S{i + 1}</td>
                          <td><span style={{ fontSize: 10, fontWeight: 700, color: posColor }}>{POS_SHORT[s.position] || "—"}</span></td>
                          <td style={{ color: T.blueGlow, fontWeight: 700 }}>{a.score || "—"}</td>
                          <td>{a.serveAcc !== null ? `${a.serveAcc}%` : "—"}</td>
                          <td>{a.attackSuccPct ?? a.mbAttPct ?? "—"}{(a.attackSuccPct ?? a.mbAttPct) !== null && (a.attackSuccPct ?? a.mbAttPct) !== undefined ? "%" : ""}</td>
                          <td>{a.settingQuality !== null ? `${a.settingQuality}%` : "—"}</td>
                          <td>{a.libPassPct ?? a.passEffPct ?? "—"}{(a.libPassPct ?? a.passEffPct) !== null ? "%" : ""}</td>
                          <td>{a.blockKillRate ?? a.simpleBlockKill ?? "—"}{(a.blockKillRate ?? a.simpleBlockKill) !== null ? "%" : ""}</td>
                          <td style={{ color: fivb !== null && fivb !== undefined ? (fivb >= 0.25 || fivb >= 2.0 ? T.greenGlow : T.amberGlow) : T.textMuted, fontFamily: "'JetBrains Mono'" }}>
                            {fivb !== null && fivb !== undefined ? fivb : "—"}
                          </td>
                          <td style={{ color: T.amberGlow, fontWeight: 700 }}>{a.aces}</td>
                          <td style={{ color: T.greenGlow, fontWeight: 700 }}>{a.monsterBlocks}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Actions */}
              <div className="btn-row" style={{ justifyContent: "space-between", marginTop: 18 }}>
                <button className="btn btn-ghost" onClick={() => setStep(1)}>← Edit Stats</button>
                <button className="btn btn-success" onClick={exportReport}>
                  📄 Export Report
                </button>
              </div>
              <p style={{ fontSize: 10, color: T.textMuted, textAlign: "right", marginTop: 5 }}>
                Downloads as HTML · Open in browser → Print → Save as PDF
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
