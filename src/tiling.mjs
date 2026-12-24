// The last screen as data. A Penrose tiling (P3, thick and thin rhombs) in which one tile is one running pod and one
// patch is one machine, and the readings of the `scheduling` view, live or recorded (src/data/hours-scheduling.json).
const PHI = (1 + Math.sqrt(5)) / 2;

// Rhombs around the centre, nearest first: { p: four corners, c: centre, r: distance, thick }
export function penrose(rounds = 6) {
  let tri = [];
  const at = (k) => [Math.cos(k * Math.PI / 10), Math.sin(k * Math.PI / 10)], cut = (a, b) => [a[0] + (b[0] - a[0]) / PHI, a[1] + (b[1] - a[1]) / PHI];
  for (let i = 0; i < 10; i += 1) { const a = at(2 * i - 1), b = at(2 * i + 1); tri.push(i % 2 ? [0, [0, 0], a, b] : [0, [0, 0], b, a]); }
  for (let n = 0; n < rounds; n += 1) tri = tri.flatMap(([kind, a, b, c]) => {
    if (!kind) { const p = cut(a, b); return [[0, c, p, b], [1, p, c, a]]; }
    const q = cut(b, a), r = cut(b, c);
    return [[1, r, c, a], [1, q, r, b], [0, r, q, a]];
  });
  // two mirrored triangles share their base and make one rhomb
  const half = new Map(), out = [];
  for (const [kind, a, b, c] of tri) {
    const m = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], key = m.map((v) => Math.round(v * 1e5)).join();
    if (half.has(key)) out.push({ p: [half.get(key), b, a, c], c: m, r: Math.hypot(...m), thick: !!kind }); else half.set(key, a);
  }
  return out.sort((x, y) => x.r - y.r || Math.atan2(x.c[1], x.c[0]) - Math.atan2(y.c[1], y.c[0]));
}

// Gives each machine as many tiles as it runs pods: the largest one the middle, the others a slice of the rim each.
// Every patch is in one piece, and stays where it is as long as the machines stay the same.
export function patches(tiles, machines) {
  const total = machines.reduce((s, m) => s + m.pods, 0), per = Math.max(1, Math.ceil(total / tiles.length)), size = (m) => Math.round(m.pods / per);
  const by = [...machines].sort((a, b) => b.pods - a.pods || a.id.localeCompare(b.id)), core = by[0], rim = by.slice(1).sort((a, b) => a.id.localeCompare(b.id));
  if (!core) return { per, used: 0, of: new Map() };
  const inner = size(core), used = Math.min(tiles.length, machines.reduce((s, m) => s + size(m), 0)), of = new Map([[core.id, tiles.slice(0, inner)]]);
  const turn = (q) => (Math.atan2(q.c[1], q.c[0]) + Math.PI * 2) % (Math.PI * 2), ring = tiles.slice(inner, used).sort((a, b) => turn(a) - turn(b));
  let i = 0; for (const m of rim) { of.set(m.id, ring.slice(i, i + size(m)).sort((a, b) => a.r - b.r)); i += size(m); }
  return { per, used, of };
}

// What the view says at each step
export function plan(doc) {
  const { start, end, stepSeconds: step } = doc.window, n = Math.round((end - start) / step) + 1, by = {}, subjects = new Set();
  for (const s of doc.series) {
    const who = s.labels.subject || s.labels.state || '', v = new Array(n).fill(null);
    for (const [t, x] of s.values) { const i = Math.round((t - start) / step); if (i >= 0 && i < n && Number.isFinite(x)) v[i] = x; }
    (by[s.metric] ||= new Map()).set(who, v);
    if (s.labels.subject) subjects.add(who);
  }
  const read = (metric, who, i) => by[metric]?.get(who)?.[i] ?? 0;
  const steps = Array.from({ length: n }, (_, i) => {
    const machines = [...subjects].filter((id) => by.machine_pods?.get(id)?.[i] != null).map((id) => {
      const ready = read('node_ready', id, i) > 0, shut = read('machine_shut', id, i) > 0, held = read('machine_cordoned', id, i) > 0;
      // Penrose shuts a machine that is running out of room. People take one out of service, or it is simply gone
      return { id, pods: read('machine_pods', id, i), placed: read('machine_placed', id, i), state: !ready || held ? 'out' : shut ? 'shut' : 'open' };
    });
    const refused = [...(by.refused_by?.keys() || [])].map((k) => [k, read('refused_by', k, i)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
    return { t: start + i * step, machines, waiting: [...(by.pods_waiting?.keys() || [])].reduce((s, k) => s + read('pods_waiting', k, i), 0), tries: read('attempts', 'unschedulable', i) / (step / 60), refused };
  }).filter((s) => s.machines.length);
  return { start, end, step, steps };
}
