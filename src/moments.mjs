// What the moments screen may claim, worked out from the readings and nothing else. The same code reads the live
// view (/api/siren/views/strands, siren-observer/observability-gitops siren_strands.py) and the recorded day
// (src/data/day-strands.json), in the page, in the build and in the tests.
//   line    one series, one point a minute: asinh(z) * 20, z in robust deviations from its own usual level.
//           null is a minute without a reading
//   jumps   the minutes at which a line leaves its usual level by SPIKE deviations
//   awake   CROWD lines, from KINDS of the four signals, jump within WINDOW minutes. No machine has to be gone for it
export const SPIKE = 5;
export const CROWD = 7;
export const KINDS = 3;
export const WINDOW = 4;
export const SIGNALS = ['cpu', 'netpol', 'restarts', 'logs'];
export const LEVEL = Math.round(Math.asinh(SPIKE) * 20);
const REACH = 7;  // minutes after an event in which a jump counts as following it
const MUTE = 2;   // minutes after a gap in monitoring in which the two-minute rates are still filling up

export function lineKey(s) { return s.labels.kind === 'cluster' ? `=${s.metric}` : `${s.metric} ${s.labels.subject}`; }

export function read({ start, lines, drops }) {
  const n = Math.max(0, ...lines.map((l) => l.q.length)), totals = lines.filter((l) => l.trunk);
  const gap = Array.from({ length: n }, (_, i) => totals.every((l) => l.q[i] === null || l.q[i] === undefined));
  let since = MUTE;
  const deaf = gap.map((g) => { since = g ? 0 : since + 1; return since <= MUTE; });
  for (let i = 0; i < Math.min(MUTE, n) && !gap[i]; i += 1) deaf[i] = false;
  for (const l of lines) {
    l.jumps = [];
    for (let i = 1; i < n; i += 1) {
      const a = Math.abs(l.q[i - 1] ?? 0), b = Math.abs(l.q[i] ?? 0);
      // read between the two samples around the crossing
      if (!deaf[i] && b >= LEVEL && a < LEVEL) l.jumps.push(i - 1 + (LEVEL - a) / (b - a));
    }
  }
  const strands = lines.filter((l) => !l.trunk);
  const burst = (from, to) => {
    const all = strands.flatMap((l) => l.jumps.filter((t) => t >= from && t <= to).map((t) => ({ t, l }))).sort((a, b) => a.t - b.t);
    for (let j = 0, h = 0; j < all.length; j += 1) {
      while (all[h].t <= all[j].t - WINDOW) h += 1;
      const w = all.slice(h, j + 1);
      if (new Set(w.map((x) => x.l)).size >= CROWD && new Set(w.map((x) => x.l.signal)).size >= KINDS) return { from: w[0].t, at: all[j].t };
    }
    return null;
  };
  const events = drops.map((d) => ({ at: Math.round((d.at - start) / 60), end: Math.round((d.end - start) / 60), machines: d.machines })).filter((e) => e.at >= 0 && e.at < n);
  for (const e of events) { const b = burst(e.at - 1, e.at + REACH); e.awake = b ? Math.max(.12, b.at - e.at) : null; }
  for (let from = 0; ;) {
    const b = burst(from, n);
    if (!b) break;
    if (!events.some((e) => b.at >= e.at - 2 && b.at <= e.at + 15)) { const at = Math.floor(b.from); events.push({ at, end: null, machines: 0, awake: b.at - at }); }
    from = b.at + 1;
  }
  events.sort((a, b) => a.at - b.at);
  for (const e of events) {
    e.hits = new Map();
    for (const l of lines) { const t = l.jumps.find((x) => x > e.at - 1 && x <= e.at + REACH); if (t !== undefined) e.hits.set(l.key, Math.max(.12, t - e.at)); }
    // a signal is reached when the first of its lines jumps
    e.cross = SIGNALS.map((id) => { const h = lines.filter((l) => l.signal === id && e.hits.has(l.key)).map((l) => e.hits.get(l.key)); return h.length ? Math.min(...h) : null; });
  }
  return { n, events, gap };
}

export const jumping = (lines, i) => lines.filter((l) => !l.trunk && l.jumps.some((t) => t <= i && t > i - WINDOW)).length;

// A view answer laid over what is already here. Lines keep their key, so a new minute never moves a line.
export function lay(state, doc) {
  const { start, stepSeconds } = doc.window;
  if (!state || stepSeconds !== 60 || start < state.start || start > state.end + 60) state = { start, end: start, lines: [], drops: [] };
  const by = new Map(state.lines.map((l) => [l.key, l])), from = Math.round((start - state.start) / 60);
  for (const s of doc.series) {
    if (!SIGNALS.includes(s.metric) || !Array.isArray(s.shape)) continue;
    const key = lineKey(s);
    if (!by.has(key)) by.set(key, { key, signal: s.metric, trunk: key[0] === '=', q: [] });
    const { q } = by.get(key);
    while (q.length < from) q.push(null);
    s.shape.forEach((v, i) => { q[from + i] = Number.isFinite(v) ? v : null; });
  }
  const seen = new Map([...state.drops, ...(doc.drops || [])].map((d) => [d.at, d]));
  return { start: state.start, end: Math.max(state.end, doc.window.end), lines: [...by.values()], drops: [...seen.values()].sort((a, b) => a.at - b.at) };
}
