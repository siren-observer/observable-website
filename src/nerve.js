import { displaySeverity } from './lanes.mjs';
// The ball of yarn: every line is one measured series, read live, and there is nothing to operate. It only shows.
// What is data: how each line bends (its last SPAN minutes), when a machine goes, when lines burst together, and
// Siren's own critical alerts. What is worked out from the data: where the lines lie, how tall they swing, and where
// the eyes are. What is drawing: the slow turn, the lids.
// The live view carries no names and no measured values. When it cannot be read, a recorded day plays and says so.
import { lay as merge, read, jumping, SIGNALS, SPIKE, CROWD, KINDS } from './moments.mjs';
import { fetchView } from './siren-data.mjs';

const root = document.querySelector('[data-organism]'), cv = root?.querySelector('canvas'), c = cv?.getContext?.('2d');
if (c) start();

function start() {
const { t, rules, recording } = JSON.parse(root.querySelector('[data-organism-data]').textContent);
const $ = (s) => root.querySelector(`[data-organism-${s}]`), clockEl = $('clock'), sayEl = $('say'), source = $('source');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u;
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const INK = '255,243,236', RED = '255,106,94';
const HUE = { cpu: '255,106,94', netpol: '58,162,255', restarts: '255,210,31', logs: '255,150,60' };
const organs = SIGNALS.map((id) => ({ id, rgb: HUE[id] }));

// ---- the readings. Live runs a little behind the clock, so each reading is already here.
const LAG = 2.5, POLL = 30000, SPAN = 40, NEWS = 900;
let day = null, live = false, N = 0, events = [], gap = [], threads = [], edition = 0, now = -1, alerts = [];
const minute = () => (Date.now() / 1000 - day.start) / 60, late = () => minute() - (N - 1);
const head = () => Math.min(minute() - LAG, Math.max(0, N - 1));
function take(doc, isLive) {
  const next = merge(live === isLive ? day : null, doc);
  if (!next.lines.length) throw new Error('no lines');
  const moved = !day || next.start !== day.start || live !== isLive;
  day = next; live = isLive; ({ n: N, events, gap } = read(day)); edition += 1;
  threads = day.lines.map((l) => {
    let held = 0;
    // a missing minute fades back to the usual level instead of jumping to it
    const z = Float64Array.from({ length: N }, (_, i) => (held = Number.isFinite(l.q[i]) ? Math.sinh(l.q[i] / 20) : held * .6));
    const old = moved ? null : threads.find((f) => f.key === l.key);
    return { ...(old && { mid: old.mid, unit: old.unit, alive: old.alive }), key: l.key, o: organs[SIGNALS.indexOf(l.signal)], trunk: l.trunk, z, q: Float32Array.from(z, (x) => Math.asinh(x) * 20), lie: lay(l.key) };
  });
  const by = new Map(threads.map((f) => [f.key, f]));
  for (const e of eyes) { e.of = e.of.map((f) => by.get(f.key)).filter(Boolean); if (e.of.length < 2 && !e.alert) e.live = false; }
  if (moved) {
    now = live ? head() : Math.max(SPAN, events[0].at - 12); found = null;
    waves(); for (let i = 0; i < 24; i += 1) { pack(SPOTS); ease(1); }
  }
  const text = live ? fill(t.live, { n: threads.length }) : fill(t.recorded, { date: new Date(day.start * 1000).toISOString().slice(0, 10) });
  if (source.textContent !== text) source.textContent = text;
  root.dataset.live = live;
  wake();
}
// the critical alerts that are on right now. One that began inside the hour is news; one that was already on is not
function takeAlerts(doc) {
  const { start, end, stepSeconds } = doc.window;
  alerts = doc.series.filter((s) => displaySeverity(s.labels) === 'critical').flatMap((s) => {
    const on = s.values.filter((p) => p[1] > 0).map((p) => p[0]), to = on.at(-1);
    if (!on.length || to < end - 2 * stepSeconds) return [];
    let from = to; for (const x of [...on].reverse()) if (from - x <= 5 * stepSeconds) from = x;
    return [{ name: s.labels.alertname, from, fresh: from > start + stepSeconds }];
  }).sort((a, b) => b.from - a.from);
}
const title = (name) => rules?.[name] || name.replace(/^(Siren|Re8ch)/, '').replace(/([a-z])([A-Z])/g, '$1 $2');

let inView = false, timer = 0, asked = 0, busy = false;
async function poll() {
  clearTimeout(timer);
  if (busy) return;
  busy = true; asked = Date.now();
  try {
    const old = !live || !day || late() > 50;
    const [doc, on] = await Promise.all([fetchView('strands', old ? '24h' : '1h'), fetchView('alerts', '1h').catch(() => null)]);
    if (!doc.window || Date.now() / 1000 - doc.window.end > 1800) throw new Error('nothing recent');
    if (on) takeAlerts(on);
    take(doc, true);
  } catch {
    // a missed answer leaves the live lines as they are; without any, the recorded day plays
    if (!live && !day) try { take(await (await fetch(recording)).json(), false); } catch { /* the stage stays dark */ }
  } finally { busy = false; }
  if (inView && !document.hidden) timer = setTimeout(poll, live ? POLL : POLL * 4);
}
const due = () => { if (inView && !document.hidden) { clearTimeout(timer); timer = setTimeout(poll, day ? Math.max(0, asked + POLL - Date.now()) : 0); } };

// ---- the ball. Every line is a straight chord of a sphere with its own last SPAN minutes drawn along it.
// Where the chords lie is worked out, not drawn by hand: spread points through the ball, give each point to its
// nearest line, lay every line through the middle of the points it won, repeat (k-means, with lines for centres).
// That makes the empty space small. A line that swings wider takes more room, so the answer moves with the data.
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const TAIL = 40, SPOTS = 2400, PULL = .35; // TAIL: places sampled on a line when laying it out
const cloud = new Float32Array(SPOTS * 3);
for (let i = 0; i < SPOTS; i += 1) { let p; do p = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]; while (dot(p, p) > 1); cloud.set(p, i * 3); }
const lies = new Map(); // where each line lies: middle p, direction u, the side it swings to n; t* is where it is heading
function lay(key) {
  if (lies.has(key)) return lies.get(key);
  seed = [...key].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 2147483646, 7) + 1; for (let i = 0; i < 5; i += 1) rnd();
  const z = rnd() * 2 - 1, a = rnd() * 6.283, u = [Math.sqrt(1 - z * z) * Math.cos(a), Math.sqrt(1 - z * z) * Math.sin(a), z]; let p;
  do p = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]; while (dot(p, p) > .8);
  const s = dot(p, u); p = p.map((x, i) => x - s * u[i]); const n = norm(cross(u, Math.abs(u[0]) < .8 ? [1, 0, 0] : [0, 1, 0]));
  const l = { p, u, n, tp: p, tu: u, tn: n, w: 1.2 + rnd() * 1.2, out: 1 + rnd() * .1, wave: new Float32Array(TAIL + 1) }; lies.set(key, l); return l;
}
// How tall a line swings is worked out from what it is doing now, never set by hand. Its middle is the median of the
// stretch on show; one unit is the swing that nine in ten of its own moves stay within. Those fill the height as they
// are; the few beyond it still rise above the rest, but are squeezed (a logarithm), so one extreme cannot flatten the line.
// Only a line that truly does not move stays straight. How unusual it is shows as brightness, not height.
const squeeze = (d) => { const a = Math.abs(d); return a <= 1 ? d : Math.sign(d) * Math.min(3, 1 + .45 * Math.log(a)); };
let tallness = .12, farAt = ''; // the height of one unit, from how much room there is between the lines
const tall = (f, x) => clamp(squeeze((x - f.mid) / f.unit) * f.alive * tallness * f.lie.side, -.6, .6);
const half = (l) => Math.sqrt(Math.max(.05, 1 - dot(l.p, l.p))) * l.out;
function reachOf(dt) {
  const i = Math.floor(now), id = `${i}|${edition}`;
  if (id !== farAt) {
    farAt = id; let length = 0;
    for (const f of threads) {
      const z = f.z.slice(Math.max(0, i - SPAN), Math.min(N, i + 2)), sorted = Float64Array.from(z).sort(), mid = sorted[sorted.length >> 1] || 0, d = Float64Array.from(z.map((x) => Math.abs(x - mid)).filter((x) => x > 1e-7)).sort();
      f.goal = { mid, unit: d.length ? d[Math.floor((d.length - 1) * .9)] : 1, alive: d.length ? 1 : 0, odd: clamp(z.reduce((m, x) => Math.max(m, Math.abs(x)), 0) / SPIKE) }; f.unit ??= f.goal.unit; f.mid ??= mid; f.alive ??= f.goal.alive; length += 2 * half(f.lie);
    }
    tallness = clamp(.8 * Math.sqrt(4.19 / Math.max(1, length)), 9 / Math.max(150, U), .24); // the gap between neighbours if the lines shared the ball evenly
  }
  const r = dt ? 1 - Math.exp(-dt * 4) : 1; for (const f of threads) { f.mid += (f.goal.mid - f.mid) * r; f.unit *= (f.goal.unit / f.unit) ** r; f.alive += (f.goal.alive - f.alive) * r; }
}
// swings are drawn across the line of sight, with "more" pointing up, so no peak is hidden by being seen end on
function facing(dt) {
  const D = [-sy * cp, sp, cy * cp];
  for (const f of threads) { const l = f.lie, n = cross(l.u, D), k = Math.hypot(...n); if (k > .12) l.n = n.map((v) => v / k); const up = -(l.n[1] * cp - (l.n[2] * cy - l.n[0] * sy) * sp), goal = Math.abs(up) > .2 ? Math.sign(up) : Math.sign(l.side || 1); l.side ??= goal; l.side += (goal - l.side) * (dt ? 1 - Math.exp(-dt * 5) : 1); }
}
function axes(M) { // the main directions of a cloud of points (Jacobi)
  const A = M.map((r) => [...r]), V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let k = 0; k < 8; k += 1) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
    if (Math.abs(A[p][q]) < 1e-10) continue;
    const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), g = (th < 0 ? -1 : 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), co = 1 / Math.sqrt(g * g + 1), s = g * co;
    for (const R of [A, V]) for (let i = 0; i < 3; i += 1) { const a = R[i][p], b = R[i][q]; R[i][p] = co * a - s * b; R[i][q] = s * a + co * b; }
    for (let i = 0; i < 3; i += 1) { const a = A[p][i], b = A[q][i]; A[p][i] = co * a - s * b; A[q][i] = s * a + co * b; }
  }
  const o = [0, 1, 2].sort((a, b) => A[b][b] - A[a][a]); return { size: o.map((i) => A[i][i]), dir: o.map((i) => [V[0][i], V[1][i], V[2][i]]) };
}
let spotAt = 0, sums = null;
// one slice of a round; when the round is complete the lines have a new place to go to
function pack(count) {
  const L = threads.map((f) => f.lie), k = L.length; if (!k) return;
  if (!sums || sums.length !== k * 10) { sums = new Float64Array(k * 10); spotAt = 0; }
  const H = L.map(half), stop = Math.min(SPOTS, spotAt + count);
  for (; spotAt < stop; spotAt += 1) {
    const x = cloud[spotAt * 3], y = cloud[spotAt * 3 + 1], z = cloud[spotAt * 3 + 2]; let best = 9, who = 0, off = 0;
    for (let i = 0; i < k; i += 1) {
      const l = L[i], a = x - l.p[0], b = y - l.p[1], d = z - l.p[2], s = a * l.u[0] + b * l.u[1] + d * l.u[2], q = a * a + b * b + d * d - s * s; if (q > (best < 9 ? (Math.sqrt(best) + .2) ** 2 : 9)) continue;
      const w = l.wave[Math.max(0, Math.min(TAIL, Math.round((1 - s / H[i]) / 2 * TAIL)))], e = q - 2 * (a * l.n[0] + b * l.n[1] + d * l.n[2]) * w + w * w; // distance to the wave, not to its base
      if (e < best) { best = e; who = i; off = w; }
    }
    const n = L[who].n, a = x - n[0] * off, b = y - n[1] * off, d = z - n[2] * off, o = who * 10;
    sums[o] += 1; sums[o + 1] += a; sums[o + 2] += b; sums[o + 3] += d; sums[o + 4] += a * a; sums[o + 5] += a * b; sums[o + 6] += a * d; sums[o + 7] += b * b; sums[o + 8] += b * d; sums[o + 9] += d * d;
  }
  if (spotAt < SPOTS) return;
  spotAt = 0;
  L.forEach((l, i) => {
    const o = i * 10, m = sums[o]; if (m < 4) return;
    const p = [sums[o + 1] / m, sums[o + 2] / m, sums[o + 3] / m], C = [[4, 5, 6], [5, 7, 8], [6, 8, 9]].map((r, a) => r.map((q, b) => sums[o + q] / m - p[a] * p[b])), g = axes(C);
    const u = dot(g.dir[0], l.tu) < 0 ? g.dir[0].map((v) => -v) : g.dir[0], trust = clamp((g.size[0] / (g.size[1] + 1e-6) - 1) / 2) * .5; // a round cloud has no direction to give
    l.tu = norm(l.tu.map((v, a) => mix(v, u[a], trust))); l.tp = p;
  });
  sums.fill(0);
  // left alone, the answer with the least empty space is a bundle of parallel sticks. Keep the directions spread evenly instead.
  for (let r = 0; r < 2; r += 1) { const Q = [0, 1, 2].map((a) => [0, 1, 2].map((b) => L.reduce((s, l) => s + l.tu[a] * l.tu[b], 0) * 3 / k)), g = axes(Q); if (k > 6) for (const l of L) { const v = g.dir.map((d, a) => dot(d, l.tu) / Math.sqrt(Math.max(.1, g.size[a]))); l.tu = norm([0, 1, 2].map((b) => v[0] * g.dir[0][b] + v[1] * g.dir[1][b] + v[2] * g.dir[2][b])); } }
  // lines that move together are drawn a little towards the point where they come closest,
  // and groups that meet in the same spot are led apart, so each eye keeps a place of its own (the eye still sits where its lines meet)
  const open = eyes.filter((e) => e.live); for (const e of open) { e.goal ||= [...e.at]; e.goal = e.goal.map((v, a) => mix(v, e.at[a], .3)); }
  for (let r = 0; r < 12; r += 1) for (const e of open) for (const o of open) if (e !== o) { const d = e.goal.map((v, a) => v - o.goal[a]), far = Math.hypot(...d) || .01, room = (e.size + o.size) * 1.9 + .06; if (far < room) e.goal = e.goal.map((v, a) => v + d[a] / far * (room - far) * .3); const out = Math.hypot(...e.goal); if (out > .72) e.goal = e.goal.map((v) => v / out * .72); }
  for (const e of open) for (const f of e.of) { const l = f.lie, d = e.goal.map((v, a) => v - l.tp[a]), s = dot(d, l.tu); l.tp = l.tp.map((v, a) => v + (d[a] - s * l.tu[a]) * PULL); }
  for (const l of L) { const s = dot(l.tp, l.tu); l.tp = l.tp.map((v, a) => v - s * l.tu[a]); }
}
function ease(rate) {
  for (const f of threads) { const l = f.lie; l.u = norm(l.u.map((v, a) => mix(v, l.tu[a], rate))); let s = dot(l.p, l.u); l.p = l.p.map((v, a) => mix(v - s * l.u[a], l.tp[a], rate)); s = dot(l.p, l.u); l.p = l.p.map((v, a) => v - s * l.u[a]); }
}
function waves(dt = 0) { facing(dt); reachOf(dt); for (const f of threads) for (let k = 0; k <= TAIL; k += 1) { const g = Math.max(0, now - k * SPAN / TAIL), j = Math.floor(g); f.lie.wave[k] = tall(f, mix(f.z[j] || 0, f.z[Math.min(N - 1, j + 1)] || 0, g - j)); } }

// ---- which lines rise and fall together. How strong is strong enough is not a fixed number: the same comparison is
// run on stretches taken from different times, which cannot be related, and the bar is set where at most one find in
// five is such a fluke.
const DRAWS = 20, FLUKE = .2, LOW = .6;
let found = null, seeking = false;
const unit = (a) => { let m = 0; for (const x of a) m += x; m /= a.length; let s = 0; for (const x of a) s += (x - m) ** 2; if (s < 1e-9) return null; s = Math.sqrt(s); return Float32Array.from(a, (x) => (x - m) / s); };
const dotN = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 1) s += a[i] * b[i]; return s; };
const related = (f, g) => f.o === g.o && (f.trunk || g.trunk); // a sum moves with its own parts, that is no news
const breath = () => new Promise((r) => { setTimeout(r, 0); });
function cut(f, end) { const x = f.q.slice(end - SPAN + 1, end + 1); let lo = 9e9, hi = -9e9; for (const v of x) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return hi - lo < 10 ? null : unit(x); }
async function survey(e, valid) {
  const T = threads, k = T.length, n = N, room = n >= SPAN * 3, hits = [], luck = []; let real = 0, fake = 0, clock = performance.now(), dice = e * 7919 + 1;
  const roll = () => { dice = (dice * 16807 + 11) % 2147483647; return dice / 2147483647; };
  for (let round = 0; round <= (room ? DRAWS : 0); round += 1) {
    const ends = T.map(() => (round ? SPAN + Math.floor(roll() * (n - SPAN)) : e)), V = T.map((f, i) => cut(f, ends[i]));
    for (let i = 0; i < k; i += 1) {
      if (V[i]) for (let j = i + 1; j < k; j += 1) { if (!V[j] || related(T[i], T[j]) || (round && Math.abs(ends[i] - ends[j]) < SPAN / 2)) continue; if (round) fake += 1; else real += 1; const r = Math.abs(dotN(V[i], V[j])); if (r < LOW) continue; if (round) luck.push(r); else hits.push({ a: T[i], b: T[j], r }); }
      if (performance.now() - clock > 7) { await breath(); if (!valid()) return null; clock = performance.now(); }
    }
  }
  hits.sort((x, y) => y.r - x.r); luck.sort((x, y) => y - x);
  let keep = 0, h = 0; hits.forEach((p, i) => { while (h < luck.length && luck[h] >= p.r) h += 1; if (h * real / Math.max(1, fake) / (i + 1) <= FLUKE) keep = i + 1; });
  return { pairs: hits.slice(0, keep), bar: keep ? hits[keep - 1].r : LOW };
}
function seek(i) { // keep the finds up to date with what is on show, one survey at a time
  const id = `${i}|${edition}`; if (seeking || i < SPAN || found?.id === id || (found && !live && i % 5)) return;
  seeking = true; const T = threads;
  survey(i, () => T === threads).then((r) => { seeking = false; if (r) { found = { ...r, id }; if (calm.matches) wake(); } });
}

// ---- the eyes. An eye is a set of lines that move together; it sits where those lines come closest to each other.
let eyes = [], sawAt = '';
// the point with the least squared distance to a set of lines, from three linear equations
function meet(of) {
  const M = [[.02, 0, 0], [0, .02, 0], [0, 0, .02]], b = [0, 0, 0];
  for (const f of of) { const { p, u } = f.lie; for (let i = 0; i < 3; i += 1) for (let j = 0; j < 3; j += 1) { const v = (i === j) - u[i] * u[j]; M[i][j] += v; b[i] += v * p[j]; } }
  const d = dot(M[0], cross(M[1], M[2])), x = [cross(M[1], M[2]), cross(M[2], M[0]), cross(M[0], M[1])].reduce((s, v, i) => s.map((q, a) => q + v[a] * b[i]), [0, 0, 0]).map((v) => v / d), r = Math.hypot(...x); return r > .8 ? x.map((v) => v / r * .8) : x;
}
const bursting = (i) => { const on = new Set(day.lines.filter((l) => !l.trunk && jumping([l], i)).map((l) => l.key)), of = threads.filter((f) => on.has(f.key)); return of.length >= CROWD && new Set(of.map((f) => f.o)).size >= KINDS ? of : null; };
function watch(i) {
  seek(i);
  const id = `${i}|${edition}|${found?.id}`; if (id === sawAt || !found) return; sawAt = id;
  const sets = [], jump = bursting(i), left = new Set(threads.map((f) => f.key)), mate = new Map(), by = new Map(threads.map((f) => [f.key, f]));
  if (jump) { sets.push({ of: jump, r: 1, burst: true }); for (const f of jump) left.delete(f.key); }
  for (const p of found.pairs) for (const [a, b] of [[p.a, p.b], [p.b, p.a]]) { if (!mate.has(a.key)) mate.set(a.key, new Map()); mate.get(a.key).set(b.key, p.r); }
  while (sets.length <= 11) { // the line with the most companions takes them; then the next
    let best = null, score = 0; for (const a of left) { let s = 0; for (const [b, r] of mate.get(a) || []) if (left.has(b)) s += r; if (s > score) { score = s; best = a; } }
    if (!best) break;
    const w = [best, ...[...mate.get(best).keys()].filter((b) => left.has(b))]; for (const b of w) left.delete(b); sets.push({ of: w.map((b) => by.get(b)).filter(Boolean), r: score / (w.length - 1) });
  }
  const old = eyes.filter((e) => e.live && !e.alert), used = new Set(); for (const e of old) e.live = false;
  for (const s of sets.sort((a, b) => b.of.length - a.of.length)) {
    if (s.of.length < 2) continue;
    const same = (e) => s.of.filter((f) => e.keys.has(f.key)).length, e = old.filter((x) => !used.has(x)).sort((a, b) => same(b) - same(a))[0], keep = e && same(e) >= Math.min(2, s.of.length);
    const eye = keep ? e : { open: 0, size: 0, look: rnd() * 7, blink: rnd() * 6, at: meet(s.of) }; if (keep) used.add(e); else eyes.push(eye);
    Object.assign(eye, { live: true, of: s.of, keys: new Set(s.of.map((f) => f.key)), r: s.r, burst: !!s.burst });
  }
}
// Siren's newest critical alert opens an eye of its own in the middle of the ball. The public view does not say which
// lines it is about, so it belongs to none. Wide awake for a quarter of an hour, half open until the alert is over
function guard() {
  const a = live ? alerts.find((x) => x.fresh) : null;
  for (const e of eyes) if (e.alert) e.live = a?.name === e.alert.name;
  if (!a) return;
  let e = eyes.find((x) => x.alert?.name === a.name); if (!e) { e = { open: 0, size: 0, look: 1.57, blink: 0, at: [0, 0, 0] }; eyes.push(e); }
  Object.assign(e, { live: true, alert: a, of: [], keys: new Set(), r: 1, wake: Date.now() / 1000 - a.from < NEWS });
}

// ---- drawing
let W = 0, H = 0, ox = 0, oy = 0, U = 1, slim = false, time = 0, alarm = 0, dark = 0, yaw = .5, pitch = -.25, spin = .07, drag = null;
let cy = 1, sy = 0, cp = 1, sp = 0;
const see = (p) => { const x = p[0] * cy + p[2] * sy, z = p[2] * cy - p[0] * sy, y = p[1] * cp - z * sp, d = z * cp + p[1] * sp, k = 3.6 / (3.6 - d); return [ox + x * U * k, oy + y * U * k, d, k]; };
function halo(x, y, r, rgb, a) { if (a <= .01) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
function word(s, x, y, size, a) { c.font = `600 ${size}px Inter,"PingFang SC","Microsoft YaHei",sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = `rgba(10,2,6,${.85 * a})`; c.strokeText(s, x, y); c.fillStyle = `rgba(${INK},${a})`; c.fillText(s, x, y); }
const line = (pts) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); };
const lit = new Map(); // how strongly each line is shown, eased
// corners sit on whole minutes, so the wave slides along its line instead of shimmering
const spot = (f, h, k, x) => { const l = f.lie, s = h * (1 - 2 * k / SPAN), w = tall(f, x) * Math.min(1, k + .5, SPAN - k + .3); return see([0, 1, 2].map((a) => l.p[a] + l.u[a] * s + l.n[a] * w)); };
function shape(f) {
  const h = half(f.lie), from = Math.floor(now), pts = [spot(f, h, 0, mix(f.z[from] || 0, f.z[Math.min(N - 1, from + 1)] || 0, now - from))];
  for (let j = from; j >= 0 && now - j <= SPAN; j -= 1) pts.push(spot(f, h, now - j, f.z[j] || 0));
  return pts;
}
function eyeball(e, r, x, y) {
  const k = Math.max(.03, e.open), lid = () => { c.beginPath(); c.moveTo(x - r * 1.3, y); c.quadraticCurveTo(x, mix(y + r * .9, y - r * 1.75, k), x + r * 1.3, y); c.quadraticCurveTo(x, mix(y + r, y + r * 1.6, k), x - r * 1.3, y); c.closePath(); };
  const px = x + Math.cos(e.look) * r * .3, py = y + Math.sin(e.look) * r * .24, grey = dark > .5;
  c.save(); lid(); c.fillStyle = '#14020a'; c.fill(); c.clip();
  const g = c.createRadialGradient(px, py, 0, x, y, r);
  (grey ? ['#8d8085', '#5c4c52', '#2c2025', '#120a0d'] : ['#ffe296', '#ff8c3c', '#ce1e28', '#46060e']).forEach((q, i) => g.addColorStop([0, .35, .75, 1][i], q));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r * .95, 0, 7); c.fill();
  if (r > 20) { c.strokeStyle = 'rgba(70,4,10,.45)'; c.lineWidth = 1; for (let i = 0; i < 30; i += 1) { const a = i / 30 * 6.283; c.beginPath(); c.moveTo(px + Math.cos(a) * r * .26, py + Math.sin(a) * r * .26); c.lineTo(x + Math.cos(a + .1) * r * .93, y + Math.sin(a + .1) * r * .93); c.stroke(); } }
  c.fillStyle = '#050106'; c.beginPath(); c.ellipse(px, py, r * mix(.13, .3, e.wide || 0), r * .62, 0, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(x - r * .32, y - r * .36, r * .11, r * .08, -.5, 0, 7); c.fill();
  c.restore(); lid(); c.strokeStyle = grey ? '#6d5a60' : '#ff6e78'; c.lineWidth = Math.max(1, r * .06); c.stroke();
}
function draw(dt) {
  const i = Math.floor(now), blind = gap[i] || (live && late() > 6), drop = events.find((e) => e.machines && now >= e.at && now < e.at + 6);
  const to = (v, goal, rate) => v + (goal - v) * (dt ? 1 - Math.exp(-dt * rate) : 1);
  watch(i); guard();
  const burst = eyes.find((x) => x.live && x.burst), boss = eyes.find((x) => x.live && x.alert);
  dark = to(dark, blind ? 1 : 0, 5); { const goal = blind ? 0 : boss?.wake ? 1 : boss || burst ? .5 : 0; alarm = to(alarm, goal, goal > alarm ? 6 : 1.2); }
  cy = Math.cos(yaw); sy = Math.sin(yaw); cp = Math.cos(pitch); sp = Math.sin(pitch);
  c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); c.clearRect(0, 0, W, H);
  halo(ox, oy, U * 1.45, '120,14,26', (.45 + alarm * .3) * (1 - dark * .8));
  c.lineCap = c.lineJoin = 'round';
  const all = [];
  for (const f of threads) {
    // the further a line is from its usual level, the brighter; a burst dims the rest
    const goal = burst ? (burst.keys.has(f.key) ? 1.25 : .3) : (eyes.some((x) => x.live && x.keys.has(f.key)) ? 1 : .75) * (.62 + .5 * f.goal.odd), on = to(lit.get(f.key) ?? goal, goal, 5);
    lit.set(f.key, on); all.push({ f, on, p: shape(f), d: see(f.lie.p)[2] });
  }
  all.sort((a, b) => a.d - b.d);
  for (const { f, on, p, d } of all) {
    const near = .5 + .5 * (d + 1) / 2, a = Math.min(1, on * near), w = f.lie.w * (.75 + near * .4) * (f.trunk ? 1.6 : 1) + (on > 1 ? 1 : 0), z = p.at(-1), g = c.createLinearGradient(p[0][0], p[0][1], z[0] + .01, z[1]), rgb = dark > .5 ? '96,82,88' : f.o.rgb;
    if (on > 1.05) { c.strokeStyle = `rgba(${rgb},.16)`; c.lineWidth = w + 7; line(p); }
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},${a * .6})`); c.strokeStyle = g; c.lineWidth = w; line(p); // older minutes are fainter
    c.fillStyle = `rgba(${dark > .5 ? rgb : INK},${Math.min(1, a * 1.1)})`; c.beginPath(); c.arc(p[0][0], p[0][1], w * .9 + .5, 0, 7); c.fill();
  }
  // a drop is one minute on every line at once: it comes in at the newest ends and travels back through the ball
  for (const x of events) { const k = now - x.at; if (!x.machines || k < 0 || k > SPAN) continue; for (const { f, on } of all) { const l = f.lie, s = half(l) * (1 - 2 * k / SPAN), p = see(l.p.map((v, q) => v + l.u[q] * s)), r = U * .011 * p[3] * (k < 1.5 ? 1.8 : 1); if (k < 2) halo(p[0], p[1], r * 5, '255,60,70', .5); c.fillStyle = `rgba(255,70,60,${(1 - k / SPAN) * Math.min(1, .45 + on * .5)})`; c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill(); } }
  eyes = eyes.filter((x) => x.live || x.open > .03);
  for (const x of eyes) {
    const want = blind || !x.live ? 0 : x.wake || x.burst ? 1 : x.alert ? .72 : .34 + clamp((x.r - (found?.bar ?? LOW)) / (1.001 - (found?.bar ?? LOW))) * .4 + .06 * Math.sin(time * .7 + x.blink), at = x.live ? meet(x.of) : x.at;
    x.open = to(x.open, want, x.wake ? 9 : 2.5); x.size = to(x.size, x.live ? (x.wake ? .2 : x.alert ? .13 : Math.min(x.burst ? .16 : .1, .04 + .008 * x.of.length)) : 0, 2.5); x.at = x.at.map((v, a) => to(v, at[a], 3)); x.wide = to(x.wide || 0, x.wake ? 1 : x.alert ? .35 : x.burst ? .7 : 0, 4); x.look = x.wake ? to(x.look, 1.57, 5) : x.look + Math.sin(time * .4 + x.blink) * dt * .8;
    x.xy = see(x.at);
  }
  for (const x of [...eyes].sort((a, b) => a.wide - b.wide || a.xy[2] - b.xy[2])) {
    const [px, py, , k] = x.xy, r = Math.max(slim ? 7 : 9, U * x.size * k) * (1 + x.wide * .12), s = time + x.blink; if (x.size < .01) continue;
    c.globalAlpha = Math.min(1, x.open * 5);
    halo(px, py, r * 3.4, '255,60,70', .5 * x.wide);
    for (let l = x.of.length > 4 || x.alert ? 3 : 1; l > 0; l -= 1) { c.beginPath(); for (let q = 0; q <= 48; q += 1) { const a = q / 48 * 6.283, w = r * (1.12 + l * .13) * (1 + .05 * Math.sin(a * 7 + s * (1 + l * .3)) + .03 * Math.sin(a * 13 - s * 1.7)); c.lineTo(px + Math.cos(a) * w * 1.16, py + Math.sin(a) * w * .92); } c.closePath(); c.fillStyle = dark > .5 ? '#1c1418' : `rgb(${86 - l * 17 + x.wide * 40},${12 - l * 2},${24 - l * 4})`; c.fill(); c.strokeStyle = `rgba(255,110,120,${(.55 - l * .1) * (1 - dark * .8)})`; c.lineWidth = 1.1; c.stroke(); }
    eyeball(x, r, px, py);
    if (x.wide > .5 && !calm.matches) for (let q = 0; q < 3; q += 1) { const w = (time * .45 + q / 3) % 1; c.beginPath(); for (let n = 0; n <= 72; n += 1) { const a = n / 72 * 6.283, d = r * (1.6 + w * 2.6) * (1 + .03 * Math.sin(a * 24 + q)); c.lineTo(px + Math.cos(a) * d, py + Math.sin(a) * d * .86); } c.strokeStyle = `rgba(${RED},${x.wide * .55 * (1 - w)})`; c.lineWidth = 3 * (1 - w) + 1; c.stroke(); }
    c.globalAlpha = 1;
    if (x.alert && x.live && !blind) word(title(x.alert.name), clamp(px, 120, W - 120), py - r * 1.55 - 8, slim ? 14 : 18, x.open);
  }
  const open = eyes.filter((x) => x.live && !x.burst && !x.alert).length;
  tell(blind ? t.blind : boss ? fill(t.alert, { x: title(boss.alert.name) }) : burst ? fill(drop ? t.dropBurst : t.burst, { n: burst.of.length }) : drop ? t.drop : !found ? t.wait : open ? fill(t.together, { n: open }) : t.apart, !!(boss || burst || drop));
}
let said = '';
function tell(text, hot) {
  const s = live ? new Date(Date.now()) : new Date((day.start + Math.floor(now) * 60) * 1000), clock = s.toISOString().slice(11, live ? 19 : 16);
  if (clockEl.textContent !== clock) clockEl.textContent = clock;
  if (said !== text) { said = text; sayEl.textContent = text; }
  sayEl.classList.toggle('hot', hot);
}

// ---- the loop
let raf = 0, last = 0;
function tick(ts) {
  raf = 0; const dt = Math.min(.05, (ts - last) / 1000 || .016); last = ts;
  if (!day || !W) return;
  if (live) { const h = head(); now = Math.abs(h - now) > 3 ? h : now + (h - now) * (1 - Math.exp(-dt * 2)); }
  else if (!calm.matches) { now += .9 * dt; if (now > N - 1) now = Math.max(SPAN, events[0].at - 12); }
  waves(calm.matches ? 0 : dt);
  if (calm.matches) { if (!live) now = events[0].at + 4; time = 3; for (let i = 0; i < 6; i += 1) { pack(SPOTS); ease(1); } draw(0); if (inView) setTimeout(wake, 1000); return; }
  time += dt; pack(500); ease(1 - Math.exp(-dt * 1.6));
  if (!drag) { spin += (.07 - spin) * Math.min(1, dt * 3); yaw += spin * dt; }
  draw(dt);
  if (inView && !document.hidden) raf = requestAnimationFrame(tick);
}
const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
function size() {
  const r = cv.parentElement; W = r.clientWidth; H = r.clientHeight; if (!W || !H) return;
  const d = Math.min(devicePixelRatio || 1, 1.5); cv.width = Math.round(W * d); cv.height = Math.round(H * d);
  slim = W < 620; U = Math.min(W * .47, H * .47) * .9; ox = W * .5; oy = H * .5; farAt = ''; wake();
}
// looking at it from another side is the one thing a visitor can do. A finger moving up or down still turns the page
cv.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', (e) => { if (!drag) return; const dx = (e.clientX - drag[0]) / U; yaw += dx; pitch = clamp(pitch - (e.pointerType === 'touch' ? 0 : (e.clientY - drag[1]) / U), -1.2, 1.2); spin = clamp(dx * 20, -2, 2); drag = [e.clientX, e.clientY]; wake(); });
for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => { drag = null; });
new ResizeObserver(size).observe(cv.parentElement);
new IntersectionObserver((all) => { inView = all.at(-1).isIntersecting; /* a burst holds older states first */ if (inView) { due(); wake(); } else clearTimeout(timer); }).observe(cv);
document.addEventListener('visibilitychange', () => { due(); wake(); });
window.NERVE = { enter: () => { inView = true; due(); wake(); } };
size();
}
