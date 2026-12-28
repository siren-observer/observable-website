// The first screen as data: every alert rule that fired in the last hours is one lane, and a lane is up while its rule
// fires. The same code reads the live view (/api/siren/views/alerts) and the recorded hours (src/data/hours-alerts.json).
export const HOURS = 6;
// Older samples may carry the previous paging severity. Keep raw telemetry intact.
const nodeEvidence = new Set(['Re8chNodeInventoryNotReady', 'SirenNodeAnomaly', 'SirenNodeAnomalySevere', 'SirenNotReadyNodeFilesystemCritical']);
const urgent = new Set(['SirenP0ServiceDown', 'SirenClusterOutputLow', 'SirenDnsQuorumLost']);
const action = new Set(['SirenP1ServiceDown', 'SirenDeliveryUnavailable', 'SirenErrorBudgetBurnFast', 'Re8chApplicationHighErrorRatio']);
export function displaySeverity({alertname, severity}) {
  if (urgent.has(alertname) && ['critical', 'high'].includes(severity)) return 'critical';
  if (action.has(alertname) && ['warning', 'critical', 'high'].includes(severity)) return 'warning';
  return 'info';
}
export function priority(lane) {
  if (lane.severity === 'critical') return 'P0';
  if (lane.severity === 'warning') return 'P1';
  return nodeEvidence.has(lane.name) || lane.name === 'SirenCoreNodeNotReady' ? 'P3' : 'P2';
}
const RANK = { critical: 2, warning: 1, info: 0 };
const REST = 1800; // quiet for less than this and it still counts as the same alert

// docs run from coarse to fine; where two overlap the later one wins. A point where a rule is missing means it was quiet.
export function lanes(docs) {
  const times = [], rules = new Map();
  for (const doc of docs) {
    const { start, end, stepSeconds } = doc.window;
    while (times.length && times.at(-1) >= start) times.pop();
    for (const r of rules.values()) for (const t of r.on.keys()) if (t >= start) r.on.delete(t);
    for (let t = start; t <= end; t += stepSeconds) times.push(t);
    for (const s of doc.series) {
      const name = s.labels.alertname, severity = displaySeverity(s.labels);
      // the watchdog fires all the time to prove that alerting works
      if (!name || name.endsWith('Watchdog')) continue;
      if (!rules.has(name)) rules.set(name, { name, severity: severity in RANK ? severity : 'warning', on: new Map() });
      for (const [t, v] of s.values) if (v > 0) rules.get(name).on.set(t, v);
    }
  }
  const list = [...rules.values()].filter((r) => r.on.size).map((r) => {
    const v = times.map((t) => r.on.get(t) || 0), runs = [];
    let up = false;
    v.forEach((x, i) => { if (x && !up) runs.push({ from: times[i], to: null }); if (!x && up) runs.at(-1).to = times[i]; up = !!x; });
    return { name: r.name, severity: r.severity, v, runs, share: v.filter(Boolean).length / v.length };
  });
  // the loud ones on top, then the one that moved last
  list.sort((a, b) => RANK[b.severity] - RANK[a.severity] || b.runs.at(-1).from - a.runs.at(-1).from || a.name.localeCompare(b.name));
  return { times, lanes: list };
}
export const runAt = (lane, t) => lane.runs.find((r) => t >= r.from && (r.to === null || t < r.to)) || null;
// since when an alert has been going, counting short breaks as the same alert
export function since(lane, t) {
  let i = lane.runs.findLastIndex((r) => r.from <= t);
  if (i < 0 || (lane.runs[i].to !== null && lane.runs[i].to <= t)) return null;
  while (i && lane.runs[i].from - lane.runs[i - 1].to < REST) i -= 1;
  return lane.runs[i].from;
}
