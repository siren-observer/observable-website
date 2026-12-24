// The last screen: what scheduling is doing, as a Penrose tiling in the stag's beam (tiling.mjs says what a tile is).
// A new pod flies out of the horn and lights up its tile; pods that no machine takes drift beside the tiling, and each
// refused attempt is one of them knocking at the edge. The number of knocks a minute is the measured one.
// What is drawing: where a patch lies, which way a tile flies.
import { penrose, patches, plan } from './tiling.mjs';
import { fetchView } from './siren-data.mjs';

const root = document.querySelector('[data-tiles]'), cv = root?.querySelector('[data-tiles-canvas]'), c = cv?.getContext?.('2d');
if (c) start();

function start() {
const { t, recording } = JSON.parse(root.querySelector('[data-tiles-data]').textContent), say = root.querySelector('[data-tiles-say]'), source = root.querySelector('[data-tiles-source]');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const TILES = penrose(6), clamp = (v) => Math.max(0, Math.min(1, v)), mix = (a, b, u) => a + (b - a) * u;
const OPEN = [[214, 150, 66], [232, 184, 104], [190, 122, 52], [226, 164, 92]], SHUT = [122, 24, 28], OUT = [44, 36, 34], WAIT = [255, 106, 94], POLL = 30000;
let data = null, live = false, at = 0, shown = -1, map = null, flights = [], knocks = [], owed = 0, W = 0, H = 0, ox = 0, oy = 0, R = 1, time = 0, inView = false, raf = 0, last = 0;
const ink = new Map(); // colour of each patch, eased

let timer = 0, asked = 0;
async function poll() {
  clearTimeout(timer); asked = Date.now();
  try {
    const doc = await fetchView('scheduling', '1h');
    if (!doc.window || Date.now() / 1000 - doc.window.end > 1800) throw new Error('nothing recent');
    const next = plan(doc); if (!next.steps.length) throw new Error('empty');
    // start a little back, then stay at the newest minute
    if (!live) at = Math.max(0, next.steps.length - 16); else { const was = data.steps[Math.min(shown, data.steps.length - 1)]?.t; shown = next.steps.findLastIndex((s) => s.t <= was); at = Math.max(at + (shown - Math.floor(at)), 0); }
    data = next; live = true;
  } catch {
    if (!data) try { data = plan(await (await fetch(recording)).json()); at = 0; } catch { /* the stag stands alone */ }
  }
  if (data) wake();
  if (inView && !document.hidden) timer = setTimeout(poll, live ? POLL : POLL * 4);
}
const due = () => { if (inView && !document.hidden) { clearTimeout(timer); timer = setTimeout(poll, data ? Math.max(0, asked + POLL - Date.now()) : 0); } };

const mouth = () => window.STAG || [W * .7, H * .25];
// a patch sits a little away from the middle, so that neighbours keep a seam between them
function settle(i) {
  const s = data.steps[i], first = !map, p = patches(TILES, s.machines), scale = 1 / (TILES[Math.max(0, p.used - 1)]?.r || 1);
  const core = [...p.of.keys()][0], cells = [];
  let open = 0;
  s.machines.forEach((m) => {
    const of = p.of.get(m.id) || [], n = of.length || 1, mid = of.reduce((a, q) => [a[0] + q.c[0] / n, a[1] + q.c[1] / n], [0, 0]), l = Math.hypot(...mid) || 1, push = m.id === core ? [0, 0] : [mid[0] / l * .075, mid[1] / l * .075];
    const goal = m.state === 'open' ? OPEN[open++ % OPEN.length] : m.state === 'shut' ? SHUT : OUT; ink.set(m.id, { now: ink.get(m.id)?.now || [...goal], goal });
    const young = Math.round(m.placed / p.per);
    of.forEach((q, k) => cells.push({ id: m.id, state: m.state, thick: q.thick, tone: ((q.c[0] * 7 + q.c[1] * 11) % 1 + 1) % 1, c: [q.c[0] * scale + push[0], q.c[1] * scale + push[1]], d: q.p.map((v) => [(v[0] - q.c[0]) * scale, (v[1] - q.c[1]) * scale]), young: k >= n - young }));
    if (!first) { const old = map.machines.find((x) => x.id === m.id), more = Math.min(6, Math.max(0, young - (live ? Math.round((old?.placed || 0) / p.per) : 0))); for (const q of cells.filter((x) => x.id === m.id && x.young).slice(0, more)) flights.push({ cell: q, t: -Math.random() * .5 }); }
  });
  map = { ...s, cells, edge: 1.1 };
  const n = s.machines.length, on = s.machines.filter((m) => m.state === 'open').length, shut = s.machines.filter((m) => m.state === 'shut').length, why = [...new Set(s.refused.map((k) => t.why[k]).filter(Boolean))].slice(0, 2);
  const line = fill(t.now, { n, on, pods: s.machines.reduce((a, m) => a + m.pods, 0) }) + (shut ? fill(t.shut, { n: shut }) : '') + (s.waiting ? fill(t.waiting, { n: s.waiting }) + (why.length ? fill(t.because, { x: why.join(t.comma) }) : '') : '') + t.stop;
  if (say.textContent !== line) say.textContent = line;
  const clock = new Date(s.t * 1000).toISOString(), src = live ? fill(t.live, { t: clock.slice(11, 16) }) : fill(t.recorded, { date: clock.slice(0, 10), t: clock.slice(11, 16) }); if (source.textContent !== src) source.textContent = src;
  root.dataset.live = live;
}
const poly = (px, py, d, k, a = 0) => { const co = Math.cos(a), si = Math.sin(a); c.beginPath(); for (const [u, v] of d) c.lineTo(px + (u * co - v * si) * R * k, py + (u * si + v * co) * R * k); c.closePath(); };
const LOOSE = [TILES.find((q) => q.thick), TILES.find((q) => !q.thick)].map((q) => q.p.map((v) => [v[0] - q.c[0], v[1] - q.c[1]]));
// the waiting pods hang in an arc on the side of the horn
const seat = (i, n) => { const m = mouth(), a0 = Math.atan2(m[1] - oy, m[0] - ox), a = a0 + (n > 1 ? (i / (n - 1) - .5) * 1.7 : 0) + .02 * Math.sin(time * .5 + i), r = R * (1.27 + .07 * (i % 2) + .02 * Math.sin(time * .8 + i * 2)); return [ox + Math.cos(a) * r, oy + Math.sin(a) * r]; };

function draw(dt) {
  c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); c.clearRect(0, 0, W, H);
  c.lineJoin = 'round';
  for (const v of ink.values()) v.now = v.now.map((q, i) => mix(q, v.goal[i], dt ? 1 - Math.exp(-dt * 3) : 1));
  const breathe = calm.matches ? 0 : time * .012, away = new Set(flights.map((f) => f.cell)), co = Math.cos(breathe), si = Math.sin(breathe), spot = (q) => [ox + (q.c[0] * co - q.c[1] * si) * R, oy + (q.c[0] * si + q.c[1] * co) * R];
  for (const q of map.cells) {
    if (away.has(q)) continue;
    const [px, py] = spot(q), base = ink.get(q.id).now, k = (q.thick ? 1 : .74) * (.86 + .2 * q.tone), glow = q.young ? .6 + .25 * Math.sin(time * 2 + q.tone * 9) : 0;
    poly(px, py, q.d, .88, breathe); c.fillStyle = `rgb(${base.map((v, i) => Math.round(mix(v * k, [255, 246, 214][i], glow)))})`; c.fill();
    if (q.state !== 'open') { c.strokeStyle = q.state === 'shut' ? '#ff5a4c' : '#75665f'; c.lineWidth = .8; c.stroke(); }
  }
  const [mx, my] = mouth(), n = Math.min(60, map.waiting);
  // a new pod: out of the horn, onto its machine
  flights = flights.filter((f) => (f.t += dt / 1.3) < 1);
  for (const f of flights) { if (f.t < 0) continue; const u = f.t * f.t * (3 - 2 * f.t), [qx, qy] = spot(f.cell), px = mix(mx, qx, u), py = mix(my, qy, u) - Math.sin(u * Math.PI) * R * .25; c.shadowColor = '#ffe9a8'; c.shadowBlur = 14; poly(px, py, f.cell.d, mix(2.4, .95, u), breathe + (1 - u) * 5); c.fillStyle = '#fff6d6'; c.fill(); c.shadowBlur = 0; }
  // the refused ones knock at the edge and come back
  if (n && !calm.matches) { owed = Math.min(3, owed + dt * map.tries / 60); while (owed >= 1) { owed -= 1; const free = [...Array(n).keys()].filter((i) => !knocks.some((k) => k.i === i)); if (free.length) knocks.push({ i: free[Math.floor(Math.random() * free.length)], t: 0 }); } }
  knocks = knocks.filter((k) => (k.t += dt / 1.1) < 1 && k.i < n);
  for (let i = 0; i < n; i += 1) {
    const k = knocks.find((q) => q.i === i), [sx, sy] = seat(i, n), l = Math.hypot(sx - ox, sy - oy), go = k ? Math.sin(k.t * Math.PI) ** .8 : 0, near = R * 1.1 / l, px = mix(sx, ox + (sx - ox) * near, go), py = mix(sy, oy + (sy - oy) * near, go), hit = k && Math.abs(k.t - .5) < .12;
    poly(px, py, LOOSE[i % 2], 1.15, i + time * .15); c.fillStyle = `rgba(${WAIT},${hit ? 1 : .22})`; c.fill(); c.strokeStyle = `rgb(${WAIT})`; c.lineWidth = 1.4; c.stroke();
    if (hit) { const a = Math.atan2(sy - oy, sx - ox); c.beginPath(); c.arc(ox, oy, R * 1.085, a - .09, a + .09); c.strokeStyle = '#ffd9c9'; c.lineWidth = 2.5; c.stroke(); }
  }
}
function tick(ts) {
  raf = 0; const dt = Math.min(.05, (ts - last) / 1000 || .016); last = ts;
  if (!data || !W) return;
  const end = data.steps.length - 1;
  if (calm.matches) at = end;
  else if (live) at = Math.min(end, at + dt * 1.6);
  else { at += dt * .55; if (at > end + 3) { at = 0; map = null; } }
  const i = Math.min(end, Math.floor(at)); if (i !== shown || !map) { shown = i; settle(i); }
  time += dt; draw(calm.matches ? 0 : dt);
  if (inView && !document.hidden) { if (calm.matches) setTimeout(wake, 1000); else raf = requestAnimationFrame(tick); }
}
const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
function size() {
  W = root.clientWidth; H = root.clientHeight; if (!W || !H) return;
  const d = Math.min(devicePixelRatio || 1, 1.5); cv.width = Math.round(W * d); cv.height = Math.round(H * d);
  if (W <= 860) { R = Math.min(W * .22, H * .13); ox = R * 1.12 + 12; oy = R * 1.2 + 20; } else { R = Math.min(W * .165, H * .32); ox = W * .43; oy = H * .47; }
  wake();
}
new ResizeObserver(size).observe(root);
new IntersectionObserver((all) => { inView = all.at(-1).isIntersecting; /* a burst holds older states first */ if (inView) { due(); wake(); } else clearTimeout(timer); }).observe(cv);
document.addEventListener('visibilitychange', () => { due(); wake(); });
size();
}
