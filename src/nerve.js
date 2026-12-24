// The moments screen: a tangled organism whose every line is one measured series, read live.
// It is restless all the time. When a machine drops out, the shake runs along each line at the minute that line
// really left its usual level, and on to the eye. The eye wakes only when enough lines jump together (moments.mjs).
// What is data: how each line bends (its last TAIL minutes), when a machine goes, when a line jumps, the alarm.
// What is drawing: where things sit, the way a line winds, and the wobble.
// The live view carries no names and no measured values. When it cannot be read, a recorded day plays and says so.
import { lay, read, jumping, SIGNALS, LEVEL, CROWD } from './moments.mjs';
import { fetchView } from './siren-data.mjs';

const root = document.querySelector('[data-organism]'), cv = root?.querySelector('canvas'), c = cv?.getContext?.('2d');
if (c) start();

function start() {
const { t, recording } = JSON.parse(root.querySelector('[data-organism-data]').textContent);
const $ = (s) => root.querySelector(`[data-organism-${s}]`), say = $('say'), clockEl = $('clock'), timesEl = $('times'), title = $('title'), source = $('source');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v) => Math.max(0, Math.min(1, v)), mix = (a, b, u) => a + (b - a) * u;
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const INK = '255,243,236', RED = '255,106,94', DIM = '211,172,166';
const HUE = { cpu: '255,106,94', netpol: '58,162,255', restarts: '255,210,31', logs: '255,150,60' };

// ---- the body, in units where the tangle fills -1..1 both ways
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, span = (a, b) => a + (b - a) * rnd();
const MACHINE = [-.8, .5], EYE = [.42, -.3];
const spot = { cpu: [-.46, -.36], netpol: [-.2, .56], restarts: [-.04, -.04], logs: [.34, .6] };
const inside = (r = 1) => { const a = rnd() * 7, q = Math.sqrt(rnd()) * r; return [Math.cos(a) * q, Math.sin(a) * q]; };
const wob = (p, amp = 1) => ({ x: p[0], y: p[1], a: rnd() * 7, b: rnd() * 7, s: span(.35, 1.1), amp });
const organs = SIGNALS.map((id) => ({ id, at: spot[id], rgb: HUE[id], glow: 0, q: [] }));
const eyes = [[-.62, -.05], [-.2, -.7], [.06, .36], [.72, .22], [-.44, .2], [.1, -.44], [.62, .56], [.8, -.12], [-.72, -.42], [.02, .82]].map((p) => ({ at: p, r: span(.026, .05), open: .5, look: rnd() * 7, turn: rnd() * 7, blink: rnd() * 6 }));
const main = { at: EYE, r: .2, open: .12, look: 2, turn: 0, blink: 3, wide: 0 };
const shapes = new Map(), TAIL = 40, STEPS = 120, TRAVEL = .55; // TRAVEL is drawing only: how long the shake takes from a signal to the eye
// a line that followed an event runs from the machine through its signal to the eye; the others hang out of the ball.
// The shape hangs on the line's key, so a line keeps its place when new readings arrive.
function wind(key, o, tied) {
  const id = key + tied;
  if (shapes.has(id)) return shapes.get(id);
  seed = [...key].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 2147483646, 7) + 1; rnd(); rnd();
  const a = rnd() * 7, first = [o.at[0] + span(-.05, .05), o.at[1] + span(-.05, .05)];
  const body = Array.from({ length: tied ? 5 : 8 }, () => wob(inside(.86), .7));
  const end = tied ? [wob([EYE[0] + span(-.1, .1), EYE[1] + span(-.12, .12)], 0)] : [wob([Math.cos(a) * 1.05, Math.sin(a) * 1.02], .8), wob([Math.cos(a + span(-.3, .3)) * span(1.25, 1.6), Math.sin(a + span(-.3, .3)) * span(1.1, 1.4)], 1.4)];
  const lead = tied ? [wob(MACHINE, 0), wob([mix(MACHINE[0], o.at[0], .5) + span(-.16, .16), mix(MACHINE[1], o.at[1], .5) + span(-.2, .2)], .6)] : [];
  const s = { w: key[0] === '=' ? 2.8 : span(1, 1.9), pts: [...lead, wob(first, 0), ...body, ...end], knot: tied ? .16 : 0 };
  shapes.set(id, s); return s;
}

// ---- the readings. Live runs a little behind the clock, so each reading is already here.
const LAG = 2.5, FROM = -2, TO = 8, POLL = 30000;
let day = null, live = false, N = 0, events = [], gap = [], threads = [], now = -1, replay = null, time = 0, tremor = .3, alarm = 0, dark = 0;
let W = 0, H = 0, sx = 1, sy = 1, ox = 0, oy = 0, U = 1, slim = false, low = false;
const minute = () => (Date.now() / 1000 - day.start) / 60, late = () => minute() - (day.end - day.start) / 60;
const head = () => Math.min(minute() - LAG, Math.max(0, N - 1));
const near = (i) => events.findIndex((e) => i >= e.at + FROM && i < e.at + TO);
const hhmm = (i) => new Date((day.start + Math.floor(i) * 60) * 1000).toISOString().slice(11, 16);
const drops = () => events.filter((e) => e.machines);
function take(doc, isLive) {
  const next = lay(live === isLive ? day : null, doc);
  if (!next.lines.length) throw new Error('no lines');
  const moved = !day || next.start !== day.start || live !== isLive;
  day = next; live = isLive; ({ n: N, events, gap } = read(day));
  for (const o of organs) o.q = day.lines.find((l) => l.trunk && l.signal === o.id)?.q || [];
  threads = day.lines.map((l) => { const o = organs[SIGNALS.indexOf(l.signal)], hits = events.map((e) => e.hits.get(l.key) ?? null); return { o, q: l.q, hits, ...wind(l.key, o, hits.some((x) => x !== null)) }; });
  if (moved) { replay = null; now = live ? head() : Math.max(0, events[0].at - 25); if (inView) enter(); }
  paint(); wake();
}
let marks = '';
function paint() {
  const list = drops().slice(live ? -3 : -4), id = `${live}${replay}${list.map((e) => e.at)}`;
  if (id !== marks) {
    marks = id;
    const focus = timesEl.contains(document.activeElement);
    const button = (text, on, go) => { const b = document.createElement('button'); b.type = 'button'; b.className = text === t.now ? 'o-moment words' : 'o-moment'; b.textContent = text; b.setAttribute('aria-pressed', on); b.addEventListener('click', () => { go(); alarm = 0; paint(); wake(); }); return b; };
    timesEl.replaceChildren(...(live ? [button(t.now, replay === null, () => { replay = null; now = head(); })] : []), ...list.map((e) => button(hhmm(e.at), replay === e.at, () => show(e))));
    if (focus) timesEl.querySelector('[aria-pressed=true]')?.focus();
    title.textContent = live ? (list.length ? t.times : t.none) : t.timesRecorded;
  }
  const text = live ? fill(t.live, { n: threads.length }) : fill(t.recorded, { date: new Date(day.start * 1000).toISOString().slice(0, 10) });
  if (source.textContent !== text) source.textContent = text;
}
function show(e) { replay = e.at; now = e.at + FROM + .8; alarm = 0; }
// entering the screen starts with the last real drop, then goes on to now
function enter() { if (!day) return; const e = drops().at(-1); if (e && !(live && head() - e.at < 3)) show(e); paint(); wake(); }

let inView = false, timer = 0, asked = 0, busy = false;
async function poll() {
  clearTimeout(timer);
  if (busy) return;
  busy = true; asked = Date.now();
  try {
    const old = !live || !day || late() > 50;
    const doc = await fetchView('strands', old ? '24h' : '1h');
    if (!doc.window || Date.now() / 1000 - doc.window.end > 1800) throw new Error('nothing recent');
    take(doc, true);
  } catch {
    // a missed answer leaves the live lines as they are; without any, the recorded day plays
    if (!live && !day) try { take(await (await fetch(recording)).json(), false); } catch { /* the body stays calm */ }
  } finally { busy = false; }
  if (inView && !document.hidden) timer = setTimeout(poll, live ? POLL : POLL * 4);
}
const due = () => { if (inView && !document.hidden) { clearTimeout(timer); timer = setTimeout(poll, day ? Math.max(0, asked + POLL - Date.now()) : 0); } };

const place = (p) => [ox + p[0] * sx, oy + p[1] * sy];
const at = (w, still) => { const m = still ? 0 : (.016 + tremor * .03) * w.amp; return [ox + (w.x + Math.sin(time * w.s + w.a) * m + Math.sin(time * w.s * 2.7 + w.b) * m * .5) * sx, oy + (w.y + Math.cos(time * w.s * .9 + w.b) * m + Math.sin(time * w.s * 3.1 + w.a) * m * .5) * sy]; };
function curve(pts) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i += 1) { const last = i === pts.length - 2, q = pts[i + 1]; c.quadraticCurveTo(pts[i][0], pts[i][1], last ? q[0] : (pts[i][0] + q[0]) / 2, last ? q[1] : (pts[i][1] + q[1]) / 2); } }
// the same curve as points, to light only a part of it
function trace(p, steps = 34) {
  const out = [], n = p.length - 2;
  for (let s = 0; s <= steps; s += 1) {
    const f = Math.min(n - 1e-6, s / steps * n), i = Math.floor(f), u = f - i, a = i ? [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2] : p[0], b = p[i + 1], z = i === n - 1 ? p[n + 1] : [(b[0] + p[i + 2][0]) / 2, (b[1] + p[i + 2][1]) / 2];
    out.push([a[0] * (1 - u) ** 2 + 2 * b[0] * u * (1 - u) + z[0] * u * u, a[1] * (1 - u) ** 2 + 2 * b[1] * u * (1 - u) + z[1] * u * u]);
  }
  return out;
}
const line = (pts) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); };
function halo(x, y, r, rgb, a) { if (a <= .01) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
function word(s, x, y, size, rgb, a, align = 'center', big) { c.font = `${big ? 400 : 600} ${size}px ${big ? '"ZCOOL QingKe HuangYou",' : 'Inter,'}"PingFang SC","Microsoft YaHei",sans-serif`; c.textAlign = align; c.lineJoin = 'round'; c.lineWidth = size > 18 ? 6 : 4; c.strokeStyle = `rgba(10,2,6,${.85 * a})`; c.strokeText(s, x, y); c.fillStyle = `rgba(${rgb},${a})`; c.fillText(s, x, y); }

// one line of yarn: the calm shape, bent by its own last TAIL minutes; newest where it starts
function yarn(f, e, m, fade) {
  const mid = trace(f.pts.map((w) => at(w)), STEPS), pts = [], n = mid.length - 1, amp = U * .0032;
  let loud = 0;
  for (let k = 0; k <= n; k += 1) {
    const p = mid[Math.max(0, k - 1)], r = mid[Math.min(n, k + 1)], l = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1;
    const g = Math.max(0, now - k / n * TAIL), j = Math.floor(g), v = mix(f.q[j] || 0, f.q[Math.min(N - 1, j + 1)] || 0, g - j), d = v * amp * Math.min(1, k / 6, (n - k) / 6);
    if (k < 8) loud = Math.max(loud, Math.abs(v));
    pts.push([mid[k][0] + (r[1] - p[1]) / l * d, mid[k][1] - (r[0] - p[0]) / l * d]);
  }
  const x = m === null ? null : f.hits[e], rest = clamp(loud / 60);
  c.strokeStyle = dark > .5 ? 'rgba(96,82,88,.5)' : `rgba(${f.o.rgb},${((f.w > 2 ? .6 : .36) + rest * .3)})`; c.lineWidth = f.w; line(pts);
  if (x === null || x === undefined || m === null || m < 0 || fade <= 0) return;
  // the shake reaches the signal the minute this line left its baseline, then runs on to the eye
  const run = m < x ? (events[e].machines ? m / x * f.knot : 0) : mix(f.knot, 1, clamp((m - x) / TRAVEL)), lit = pts.slice(events[e].machines ? 0 : Math.floor(f.knot * n), Math.max(2, Math.ceil(run * pts.length)));
  if (lit.length < 2) return;
  c.strokeStyle = `rgba(${f.o.rgb},${.2 * fade})`; c.lineWidth = 8; line(lit);
  c.strokeStyle = `rgba(${f.o.rgb},${fade})`; c.lineWidth = f.w + 1; line(lit);
  if (run < 1) { const h = lit.at(-1); halo(h[0], h[1], U * .08, f.o.rgb, .8); c.fillStyle = `rgb(${INK})`; c.beginPath(); c.arc(h[0], h[1], U * .012, 0, 7); c.fill(); }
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
function organ(o, i, live) {
  const [x, y] = place(o.at), v = clamp(live / 14), r = U * (.066 + .05 * v), jig = time * (1.4 + v * 9);
  halo(x, y, r * 3.2, o.rgb, (.16 + .6 * o.glow) * (1 - dark * .8));
  for (let layer = 2; layer >= 0; layer -= 1) {
    c.beginPath();
    for (let q = 0; q <= 40; q += 1) { const a = q / 40 * 6.283, k = r * (1 + layer * .2) * (1 + .1 * Math.sin(a * 5 + jig * .5 + i) + (.05 + v * .12) * Math.sin(a * 9 - jig + layer)); c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
    c.closePath();
    c.fillStyle = dark > .5 ? `rgba(70,58,62,${.9 - layer * .3})` : `rgba(${o.rgb},${[mix(.6, 1, o.glow), .22, .12][layer]})`; c.fill();
    c.strokeStyle = `rgba(${o.rgb},${.5 * (1 - dark)})`; c.lineWidth = 1; c.stroke();
  }
  c.fillStyle = 'rgba(20,2,10,.55)'; c.beginPath(); c.arc(x + Math.sin(jig * .3) * r * .2, y, r * .3, 0, 7); c.fill();
}

function draw(dt) {
  const e = near(now), ev = e < 0 ? null : events[e], m = ev ? now - ev.at : null, i = Math.floor(now), u = now - i, blind = gap[i] || (live && replay === null && late() > 6);
  const off = organs.map((o) => mix(Math.abs(o.q[i] || 0), Math.abs(o.q[Math.min(N - 1, i + 1)] || 0), u) / LEVEL * 5);
  const gone = !!ev && ev.machines > 0 && m >= 0 && now < Math.max(ev.end + 1, ev.at + 1.6), awake = m !== null && ev.awake !== null && m >= ev.awake + TRAVEL, fade = m === null ? 0 : 1 - clamp((m - 5.6) / 2);
  const reached = organs.map((o, k) => m !== null && ev.cross[k] !== null && m >= ev.cross[k]), hit = organs.map((o, k) => m === null ? off[k] >= 5 * .9 : reached[k]);
  const alone = m === null && !blind && off.some((v) => v >= 5) && { ids: organs.filter((_, k) => off[k] >= 5).map((o) => o.id) };
  const to = (v, goal, rate) => v + (goal - v) * (dt ? 1 - Math.exp(-dt * rate) : 1);
  dark = to(dark, blind ? 1 : 0, 5); alarm = to(alarm, awake ? fade : 0, awake ? 7 : 2.5);
  tremor = to(tremor, blind ? .05 : Math.min(1.5, .3 + off.reduce((a, b) => a + Math.min(b, 12), 0) / 22), 5);
  organs.forEach((o, k) => { o.glow = to(o.glow, blind ? 0 : hit[k] ? (m === null ? .7 : fade) : clamp(off[k] / 12) * .3, 8); });

  c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); c.clearRect(0, 0, W, H);
  const [ex, ey] = place(EYE), [mx, my] = place(MACHINE);
  halo(ox, oy, Math.max(sx, sy) * 1.1, '120,14,26', .42 * (1 - dark * .8)); halo(ex, ey, U * (.75 + alarm * .5), '255,60,70', (.2 + alarm * .45) * (1 - dark));
  c.lineCap = c.lineJoin = 'round';
  for (const f of threads) yarn(f, e, m, fade);
  // the machine
  const mr = U * .075;
  halo(mx, my, mr * 3, gone ? '255,60,70' : INK, gone ? .75 : .14 * (1 - dark));
  c.save(); c.translate(mx, my); c.rotate(gone ? .22 * Math.sin(time * 26) * (calm.matches ? 0 : 1) : .06 * Math.sin(time)); c.fillStyle = gone ? '#1a0408' : '#3d1a23'; c.strokeStyle = gone ? '#ff5a4c' : `rgba(${INK},.8)`; c.lineWidth = 2.2; c.beginPath(); c.rect(-mr, -mr * .85, mr * 2, mr * 1.7); c.fill(); c.stroke();
  c.beginPath(); if (gone) { c.moveTo(-mr * .45, -mr * .4); c.lineTo(mr * .45, mr * .4); c.moveTo(mr * .45, -mr * .4); c.lineTo(-mr * .45, mr * .4); } else for (const q of [-.35, .05, .45]) { c.moveTo(-mr * .6, mr * q); c.lineTo(mr * .6, mr * q); } c.stroke(); c.restore();
  organs.forEach((o, k) => organ(o, k, off[k]));

  // eyes: wander when nothing matters, glance at a lone burst, all turn to the machine when it counts
  const count = m === null ? 0 : ev.cross.filter((x) => x !== null && m >= x + TRAVEL).length * (fade > .3 ? 1 : 0);
  const aim = (a, b) => { const p = place(a), q = place(b); return Math.atan2(q[1] - p[1], q[0] - p[0]); };
  for (const q of [...eyes, main]) {
    const big = q === main, lone = alone && organs.find((o) => o.id === alone.ids[0]);
    let goal = q.turn + Math.sin(time * .5 + q.blink) * 1.5, open = big ? .12 : .42 + .2 * Math.sin(time * .7 + q.blink);
    if (blind) open = .02;
    else if (awake && fade > .2) { goal = aim(q.at, ev.machines ? MACHINE : organs[ev.cross.indexOf(Math.min(...ev.cross.filter((x) => x !== null)))].at); open = 1; } else if (count || (m !== null && m > .3 && fade > .3)) { const last = organs.filter((_, k) => reached[k]).at(-1); if (last) goal = aim(q.at, last.at); open = big ? .16 + count * .16 : .7; } else if (lone && (big || Math.hypot(q.at[0] - lone.at[0], q.at[1] - lone.at[1]) < .7)) { goal = aim(q.at, lone.at); open = big ? .22 : .75; }
    const turn = Math.atan2(Math.sin(goal - q.look), Math.cos(goal - q.look));
    q.look += turn * (dt ? 1 - Math.exp(-dt * 7) : 1); q.open = to(q.open, open, awake ? 12 : 5); if (big) q.wide = alarm;
    const [x, y] = place(q.at), r = big ? U * .2 * (1 + alarm * .14) : q.r * U * (1 + alarm * .5);
    if (big) { // the lids it grows out of
      for (let l = 3; l > 0; l -= 1) { c.beginPath(); for (let k = 0; k <= 60; k += 1) { const a = k / 60 * 6.283, w = r * (1.12 + l * .13) * (1 + .05 * Math.sin(a * 7 + time * (1 + l * .3)) + .03 * Math.sin(a * 13 - time * 1.7)); c.lineTo(x + Math.cos(a) * w * 1.16, y + Math.sin(a) * w * .92); } c.closePath(); c.fillStyle = dark > .5 ? `rgb(${30 - l * 4},${22 - l * 3},${26 - l * 3})` : `rgb(${86 - l * 17 + alarm * 40},${12 - l * 2},${24 - l * 4})`; c.fill(); c.strokeStyle = `rgba(255,110,120,${(.5 - l * .1) * (1 - dark * .8)})`; c.lineWidth = 1.2; c.stroke(); }
      if (alarm > .02 && !calm.matches) for (let k = 0; k < 3; k += 1) { const w = (time * .45 + k / 3) % 1; c.beginPath(); for (let n = 0; n <= 72; n += 1) { const a = n / 72 * 6.283, d = r * (1.6 + w * 3) * (1 + .03 * Math.sin(a * 24 + k)); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * .86); } c.strokeStyle = `rgba(${RED},${alarm * .6 * (1 - w)})`; c.lineWidth = 3 * (1 - w) + 1; c.stroke(); }
    }
    eyeball(q, r, x, y);
  }

  // names last, over everything
  const fs = low ? 12 : slim ? 14 : 17;
  organs.forEach((o, k) => { const [x, y] = place(o.at), on = hit[k] && (m === null || fade > .3); word(t.names[o.id], x, y + U * .17 + (slim ? 4 : 6), fs, INK, on ? 1 : .72); if (m !== null && on && fade > .3 && !low) word(fill(t.late, { m: Math.max(1, Math.ceil(ev.cross[k])) }), x, y + U * .17 + (slim ? 21 : 27), 13, o.rgb, 1); });
  word(gone ? t.gone : t.machine, mx, my + mr + (slim ? 20 : 26), fs, gone ? '255,120,110' : INK, gone ? 1 : .8);
  if (alarm > .05) word(t.awake, ex, ey - U * .3 - (slim ? 8 : 14), slim ? 24 : 36, INK, alarm, 'center', 1);
  drawDay();
  const who = (ids) => ids.map((id) => t.names[id]).join(t.comma), got = organs.filter((_, k) => reached[k]).map((o) => o.id);
  if (blind) tell(hhmm(now), t.blind);
  else if (awake && fade > .2) tell(hhmm(now), fill(t.alert, { n: Math.max(CROWD, jumping(day.lines, now)), k: got.length }), true);
  else if (m !== null && m >= 0 && fade > .2) tell(hhmm(now), got.length ? fill(t.spread, { who: who(got) }) : ev.machines ? t.drop : t.quiet, true);
  else if (alone) tell(hhmm(now), fill(t.alone, { who: who(alone.ids) }));
  else tell(hhmm(now), t.quiet);
}

function drawDay() {
  const y = H - (slim ? 16 : 20), a = slim ? 14 : W * .1, b = W - (slim ? 50 : 64), X = (i) => a + i / Math.max(1, N - 1) * (b - a);
  c.lineCap = 'butt'; c.strokeStyle = `rgba(${DIM},.35)`; c.lineWidth = 1; c.beginPath(); c.moveTo(a, y); c.lineTo(b, y); c.stroke();
  for (const e of events) { c.fillStyle = `rgba(${RED},${e.machines ? 1 : .55})`; c.beginPath(); c.moveTo(X(e.at), y - 9); c.lineTo(X(e.at) + 6, y); c.lineTo(X(e.at), y + 9); c.lineTo(X(e.at) - 6, y); c.fill(); }
  c.fillStyle = `rgb(${INK})`; c.beginPath(); c.arc(X(now), y, 4, 0, 7); c.fill();
}
let said = '';
function tell(clock, msg, hot) { if (clockEl.textContent !== clock) clockEl.textContent = clock; if (said !== msg) { said = msg; say.textContent = msg; say.classList.toggle('hot', !!hot); } }

// ---- the loop
let raf = 0, last = 0;
function step(dt) {
  if (replay !== null) {
    const m = now - replay;
    if (calm.matches) { now = replay + 4.6; return; }
    now += (m < 3 ? .42 : 1.1) * dt;
    if (m > TO) { replay = null; if (live) now = head(); paint(); }
  } else if (live) { const h = head(); now = Math.abs(h - now) > 3 ? h : now + (h - now) * (1 - Math.exp(-dt * 2)); }
  else {
    // the recorded day: quiet hours run fast, a drop slows it to a crawl, and its start is never jumped over
    const e = near(now), pace = e < 0 ? 9 : now - events[e].at < 3 ? .42 : 1.1, next = events.find((x) => x.at + FROM > now);
    now = Math.min(now + pace * dt, next ? next.at + FROM + .001 : N); if (now >= N - 1) now = 0;
  }
}
function tick(ts) {
  raf = 0; const dt = Math.min(.05, (ts - last) / 1000 || .016); last = ts;
  if (!day || !W) return;
  if (calm.matches) { if (replay === null && !live) show(drops().at(-1)); step(dt); time = 3; draw(0); return; }
  time += dt; step(dt); draw(dt);
  if (inView && !document.hidden) raf = requestAnimationFrame(tick);
}
const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
function size() {
  const r = cv.parentElement; W = r.clientWidth; H = r.clientHeight; if (!W || !H) return;
  const d = Math.min(devicePixelRatio || 1, 1.5); cv.width = Math.round(W * d); cv.height = Math.round(H * d);
  slim = W < 620; low = H < 330; const top = low ? 30 : slim ? 44 : 64, bot = low ? 52 : slim ? 62 : 74;
  sx = slim ? W * .43 : Math.min(W * .42, (H - top - bot) * .82); sy = (H - top - bot) / 2; ox = W * .5; oy = top + sy; U = Math.min(sx, sy) * (slim ? .92 : 1);
  if (day) draw(0); wake();
}
root.dataset.mode = 'live';
new ResizeObserver(size).observe(cv.parentElement);
new IntersectionObserver((q) => { inView = q.at(-1).isIntersecting; last = 0; if (inView) { due(); wake(); } else clearTimeout(timer); }).observe(cv);
document.addEventListener('visibilitychange', () => { last = 0; due(); wake(); });
calm.addEventListener('change', wake);
document.fonts?.ready.then(() => { if (W && day) draw(0); });
size();
// read ahead, so the lines are there when the page turns
(window.requestIdleCallback || setTimeout)(() => poll());
window.NERVE = { enter };
}
