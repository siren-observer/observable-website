// The day the "moments" screen replays: one point a minute, cluster-wide totals (src/data/day-minutes.json).
// Everything the screen claims is worked out here at build time, so the page cannot say more than the data does.
//   off    a signal is off its baseline when it is SPIKE robust deviations (median / MAD) from the day's median
//   alert  the creature wakes when QUORUM signals are off within WINDOW minutes
// Minutes when monitoring itself was down are left out: nothing can be read from them.

export const SPIKE = 5;
export const QUORUM = 3;
export const WINDOW = 3;
const REACH = 6; // minutes after a drop in which a signal counts as following it

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function readDay(day) {
  const { blind: [b0, b1], ready } = day;
  const n = ready.length;
  const seen = (i) => i < b0 || i > b1;
  const ids = Object.keys(day.signals);
  const z = Object.fromEntries(ids.map((id) => {
    const values = day.signals[id];
    const ok = values.filter((v) => v !== null);
    const med = median(ok);
    const mad = 1.4826 * median(ok.map((v) => Math.abs(v - med)));
    return [id, values.map((v, i) => (v === null || !seen(i) ? 0 : (v - med) / mad))];
  }));
  const off = (id, i) => Math.abs(z[id][i] ?? 0) >= SPIKE;
  const drops = [];
  for (let i = 1; i < n; i += 1) if (ready[i] === 0 && ready[i - 1] === 1) drops.push(i);

  const alerts = [];
  for (let i = 0, on = false; i < n; i += 1) {
    const now = ids.filter((id) => { for (let j = Math.max(0, i - WINDOW + 1); j <= i; j += 1) if (off(id, j)) return true; return false; }).length >= QUORUM;
    if (now && !on) alerts.push(i);
    on = now;
  }

  const nearDrop = (i) => drops.some((d) => i >= d - 1 && i <= d + REACH);
  // bursts with no drop behind them; signals that burst together count as one
  const alone = [];
  for (let i = 0; i < n; i += 1) {
    const now = ids.filter((id) => off(id, i));
    if (!now.length || nearDrop(i)) continue;
    const last = alone.at(-1);
    if (last && i - last.end <= 5) { last.end = i; for (const id of now) if (!last.ids.includes(id)) last.ids.push(id); } else alone.push({ at: i, end: i, ids: now });
  }

  const signals = ids.map((id) => {
    // the slowest of the times it took to leave its baseline; the data is one point a minute, so never less than one
    const within = Math.max(1, ...drops.map((d) => { for (let o = 0; o <= REACH; o += 1) if (off(id, d + o)) return o; return 0; }));
    const hits = drops.filter((d) => { for (let o = 0; o <= REACH; o += 1) if (off(id, d + o)) return true; return false; }).length;
    const free = []; for (let i = 0; i + REACH < n; i += 1) if (!nearDrop(i) && seen(i)) free.push(i);
    const chance = free.filter((i) => { for (let o = 0; o <= REACH; o += 1) if (off(id, i + o)) return true; return false; }).length / free.length;
    return { id, hits, within, alone: alone.filter((a) => a.ids.includes(id)).length, chance };
  });
  return { start: day.start, minutes: n, blind: day.blind, drops, alerts, alone, signals, z: Object.fromEntries(ids.map((id) => [id, z[id].map((v) => Math.round(Math.max(-40, Math.min(40, v)) * 10))])) };
}
