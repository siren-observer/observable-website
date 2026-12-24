"use strict";
// The "moments" screen: a tangled organism replaying one real day, one point a minute (src/moments.mjs).
// It is restless all the time. When a machine drops out, the shake runs along the nerves to each signal at
// the minute that signal really left its baseline, and on to the eye. The eye wakes only when enough signals
// arrive together; a signal that bursts on its own does not wake it.
// What is data: when the machine is gone, how far each signal is off, the bursts, the alerts, the outage.
// What is drawing: where things sit, and every faint fibre in the tangle.
{
const root = document.querySelector('[data-organism]'), cv = root && root.querySelector('canvas'), c = cv && cv.getContext && cv.getContext('2d');
if (c) {
const day = JSON.parse(root.querySelector('[data-organism-data]').textContent), t = day.t;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => v * v * (3 - 2 * v), mix = (a, b, u) => a + (b - a) * u;
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const hhmm = (i) => new Date(Date.parse(day.start) + Math.floor(i) * 6e4).toISOString().slice(11, 16);
const INK = '255,243,236', RED = '255,106,94', DIM = '211,172,166';
const HUE = { cpu: '255,106,94', netpol: '58,162,255', restarts: '255,210,31', logs: '255,150,60' };
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const span = (a, b) => a + (b - a) * rnd();

// ---- the body, in units where the tangle fills -1..1 both ways
const MACHINE = [-.8, .5], EYE = [.42, -.3];
const spot = { cpu: [-.46, -.36], netpol: [-.2, .56], restarts: [-.04, -.04], logs: [.34, .6] };
const inside = (r = 1) => { const a = rnd() * 7, q = Math.sqrt(rnd()) * r; return [Math.cos(a) * q, Math.sin(a) * q]; };
const wob = (p, amp = 1) => ({ x: p[0], y: p[1], a: rnd() * 7, b: rnd() * 7, s: span(.35, 1.1), amp });
const tangle = Array.from({ length: 74 }, (_, i) => ({ pts: Array.from({ length: 5 + (i % 4) }, () => wob(inside(i % 5 ? .82 : .98), span(.5, 1.5))), w: i % 9 ? span(.5, 1.7) : span(4, 8), a: span(.2, .56), hue: i % 6 }));
const feelers = Array.from({ length: 34 }, (_, i) => { const a = i / 34 * Math.PI * 2 + span(-.1, .1), l = span(.16, .42), k = span(-.9, .9); return { pts: [.62, .8, .92, 1].map((r, n) => wob([Math.cos(a + k * n * .09) * (r + (n > 1 ? l * (n - 1) * .5 : 0)), Math.sin(a + k * n * .09) * (r + (n > 1 ? l * (n - 1) * .5 : 0))], .6 + n * .7)), w: span(1, 2.6) }; });
const nerve = (from, to) => Array.from({ length: day.drops.length }, () => { const side = span(-.34, .34), dx = to[0] - from[0], dy = to[1] - from[1]; return [wob(from, 0), ...[.28, .55, .8].map((u, n) => wob([from[0] + dx * u - dy * side * Math.sin(u * 3 + n) + span(-.09, .09), from[1] + dy * u + dx * side * Math.sin(u * 3 + n) + span(-.09, .09)], .8)), wob(to, 0)]; });
const organs = day.signals.map((s) => ({ ...s, at: spot[s.id], rgb: HUE[s.id], z: day.z[s.id], into: nerve(MACHINE, spot[s.id]), out: nerve(spot[s.id], EYE), glow: 0 }));
const eyes = [[-.62, -.05], [-.2, -.7], [.06, .36], [.72, .22], [-.44, .2], [.1, -.44], [.62, .56], [.8, -.12], [-.72, -.42], [.02, .82]].map((p, i) => ({ at: p, r: span(.026, .05), open: .5, look: rnd() * 7, turn: rnd() * 7, blink: rnd() * 6, i }));
const main = { at: EYE, r: .2, open: .12, look: 2, turn: 0, blink: 3, wide: 0 };

// ---- time. Quiet hours run fast, a burst slows the day a little, a drop slows it to a crawl.
const N = day.minutes, FROM = -2, TO = 8;
const near = (i) => day.drops.findIndex((d) => i >= d + FROM && i < d + TO);
// minutes after a drop at which a signal crosses the line, read between the two samples around it
const cross = organs.map((o) => day.drops.map((d) => { for (let k = 0; k <= 6; k += 1) { const b = Math.abs(o.z[d + k]) / 10, a = Math.abs(o.z[d + k - 1]) / 10; if (b >= day.spike) return Math.max(.12, a >= day.spike ? k : k - 1 + (day.spike - a) / (b - a)); } return null; }));
const TRAVEL = .55; // drawing only: how long the shake takes from a signal to the eye
const wakes = day.drops.map((_, e) => cross.map((x) => x[e]).filter((v) => v !== null).sort((a, b) => a - b)[day.quorum - 1] + TRAVEL);
let now = Math.max(0, day.drops[0] - 45), picked = null, hold = null;
const speed = (i) => near(i) >= 0 ? (i - day.drops[near(i)] < 3 ? .42 : 1.1) : day.alone.some((a) => i > a.at - 2 && i < a.end + 1) ? 3.2 : i >= day.blind[0] - 1 && i <= day.blind[1] ? 2.2 : 75;

let W = 0, H = 0, sx = 1, sy = 1, ox = 0, oy = 0, U = 1, slim = false, low = false, time = 0, tremor = .3, alarm = 0, dark = 0;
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

// a nerve is one strand for every time the signal followed; the shake runs along it from 0 to 1
function shake(strands, rgb, run, fade, e) {
  strands.forEach((s, i) => {
    const p = s.map((w) => at(w)), lead = i === e;
    c.lineCap = c.lineJoin = 'round';
    curve(p); c.strokeStyle = `rgba(${rgb},${.2 * (1 - dark)})`; c.lineWidth = 1.1; c.stroke();
    if (run <= 0 || fade <= 0) return;
    const pts = trace(p), cut = pts.slice(0, Math.max(2, Math.ceil(run * pts.length)));
    c.strokeStyle = `rgba(${rgb},${.22 * fade})`; c.lineWidth = lead ? 11 : 5; line(cut);
    c.strokeStyle = `rgba(${rgb},${(lead ? 1 : .55) * fade})`; c.lineWidth = lead ? 3 : 1.4; line(cut);
    if (run < 1 && lead) { const h = cut.at(-1); halo(h[0], h[1], U * .1, rgb, .9); c.fillStyle = `rgb(${INK})`; c.beginPath(); c.arc(h[0], h[1], U * .017, 0, 7); c.fill(); }
  });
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

function drawDay() {
  const y = H - (slim ? 16 : 20), a = slim ? 14 : W * .1, b = W - (slim ? 50 : 64), X = (i) => a + i / (N - 1) * (b - a);
  c.lineCap = 'butt'; c.strokeStyle = `rgba(${DIM},.35)`; c.lineWidth = 1; c.beginPath(); c.moveTo(a, y); c.lineTo(b, y); c.stroke();
  c.strokeStyle = `rgba(${DIM},.75)`; c.beginPath(); for (const q of day.alone) { c.moveTo(X(q.at), y - 5); c.lineTo(X(q.at), y + 5); } c.stroke();
  for (const d of day.drops) { c.fillStyle = `rgb(${RED})`; c.beginPath(); c.moveTo(X(d), y - 9); c.lineTo(X(d) + 6, y); c.lineTo(X(d), y + 9); c.lineTo(X(d) - 6, y); c.fill(); }
  c.fillStyle = `rgb(${INK})`; c.beginPath(); c.arc(X(now), y, 4, 0, 7); c.fill();
}

const say = root.querySelector('[data-organism-say]'), clockEl = root.querySelector('[data-organism-clock]'), buttons = [...root.querySelectorAll('[data-organism-focus]')];
let said = '';
function tell(clock, msg, hot) { if (clockEl.textContent !== clock) clockEl.textContent = clock; if (said !== msg) { said = msg; say.textContent = msg; say.classList.toggle('hot', !!hot); } }
const names = (ids) => ids.map((id) => t.names[id]).join(t.comma);

function draw(dt) {
  const e = near(now), m = e < 0 ? null : now - day.drops[e], i = Math.floor(now), u = now - i, blind = now >= day.blind[0] - .5 && now <= day.blind[1] - .2;
  const live = organs.map((o) => mix(Math.abs(o.z[i] || 0), Math.abs(o.z[Math.min(N - 1, i + 1)] || 0), u) / 10);
  const down = m !== null && m >= 0 && m < 1.6, awake = m !== null && m >= wakes[e], fade = m === null ? 0 : 1 - clamp((m - 5.6) / 2);
  const reached = organs.map((o, k) => m !== null && cross[k][e] !== null && m >= cross[k][e]), hit = organs.map((o, k) => m === null ? live[k] >= day.spike * .9 : reached[k]);
  const alone = m === null && !blind && day.alone.find((a) => now > a.at - 1 && now < a.end + 1.6);
  const to = (v, goal, rate) => v + (goal - v) * (dt ? 1 - Math.exp(-dt * rate) : 1);
  dark = to(dark, blind ? 1 : 0, 5); alarm = to(alarm, awake ? fade : 0, awake ? 7 : 2.5);
  tremor = to(tremor, blind ? .05 : Math.min(1.5, .3 + live.reduce((a, b) => a + Math.min(b, 12), 0) / 22), 5);
  organs.forEach((o, k) => { o.glow = to(o.glow, blind ? 0 : hit[k] ? (m === null ? .7 : fade) : clamp(live[k] / 12) * .3, 8); });

  c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); c.clearRect(0, 0, W, H);
  const [ex, ey] = place(EYE), [mx, my] = place(MACHINE);
  halo(ox, oy, Math.max(sx, sy) * 1.1, '120,14,26', .42 * (1 - dark * .8)); halo(ex, ey, U * (.75 + alarm * .5), '255,60,70', (.2 + alarm * .45) * (1 - dark));
  // the tangle: always moving, never the same twice
  c.lineCap = 'round';
  for (const f of feelers) { curve(f.pts.map((w) => at(w))); c.strokeStyle = dark > .5 ? 'rgba(84,70,75,.4)' : `rgba(190,46,60,${.4 + alarm * .3})`; c.lineWidth = f.w; c.stroke(); }
  for (const f of tangle) {
    curve(f.pts.map((w) => at(w)));
    if (f.w > 3) { c.strokeStyle = 'rgba(20,3,10,.9)'; c.lineWidth = f.w + 3; c.stroke(); }
    c.strokeStyle = dark > .5 ? `rgba(92,78,84,${f.a * .7})` : `rgba(${[176, 214, 150, 235, 120, 190][f.hue]},${[34, 60, 22, 88, 20, 44][f.hue]},${[50, 70, 40, 92, 44, 84][f.hue]},${Math.min(.8, f.a * (f.w > 3 ? 1.5 : 1) * (1 + alarm * .5) * (fade && !awake ? .75 : 1))})`; c.lineWidth = f.w; c.stroke();
  }
  // the way the shake travels: machine, signal, eye
  organs.forEach((o, k) => {
    const x = m === null ? null : cross[k][e];
    shake(o.into, o.rgb, x === null || m === null ? 0 : clamp(m / x), fade, e);
    shake(o.out, o.rgb, x === null || m === null ? (alone && alone.ids.includes(o.id) ? .3 : 0) : clamp((m - x) / TRAVEL), m === null ? .5 : fade, e < 0 ? 0 : e);
  });
  // the machine
  const mr = U * .075;
  halo(mx, my, mr * 3, down ? '255,60,70' : INK, down ? .75 : .14 * (1 - dark));
  c.save(); c.translate(mx, my); c.rotate(down ? .22 * Math.sin(time * 26) * (calm.matches ? 0 : 1) : .06 * Math.sin(time)); c.fillStyle = down ? '#1a0408' : '#3d1a23'; c.strokeStyle = down ? '#ff5a4c' : `rgba(${INK},.8)`; c.lineWidth = 2.2; c.beginPath(); c.rect(-mr, -mr * .85, mr * 2, mr * 1.7); c.fill(); c.stroke();
  c.beginPath(); if (down) { c.moveTo(-mr * .45, -mr * .4); c.lineTo(mr * .45, mr * .4); c.moveTo(mr * .45, -mr * .4); c.lineTo(-mr * .45, mr * .4); } else for (const q of [-.35, .05, .45]) { c.moveTo(-mr * .6, mr * q); c.lineTo(mr * .6, mr * q); } c.stroke(); c.restore();
  organs.forEach((o, k) => organ(o, k, live[k]));

  // eyes: wander when nothing matters, glance at a lone burst, all turn to the machine when it counts
  const count = m === null ? 0 : cross.filter((x) => x[e] !== null && m >= x[e] + TRAVEL).length * (fade > .3 ? 1 : 0);
  const aim = (a, b) => { const p = place(a), q = place(b); return Math.atan2(q[1] - p[1], q[0] - p[0]); };
  for (const q of [...eyes, main]) {
    const big = q === main, lone = alone && organs.find((o) => o.id === alone.ids[0]);
    let goal = q.turn + Math.sin(time * .5 + q.blink) * 1.5, open = big ? .12 : .42 + .2 * Math.sin(time * .7 + q.blink);
    if (blind) open = .02;
    else if (awake && fade > .2) { goal = aim(q.at, MACHINE); open = 1; } else if (count || (m !== null && m > .3 && fade > .3)) { const last = organs.filter((_, k) => reached[k]).at(-1); if (last) goal = aim(q.at, last.at); open = big ? .16 + count * .16 : .7; } else if (lone && (big || Math.hypot(q.at[0] - lone.at[0], q.at[1] - lone.at[1]) < .7)) { goal = aim(q.at, lone.at); open = big ? .22 : .75; }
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
  organs.forEach((o, k) => { const [x, y] = place(o.at), on = hit[k] && (m === null || fade > .3); word(t.names[o.id], x, y + U * .17 + (slim ? 4 : 6), fs, INK, on ? 1 : .72); if (m !== null && on && fade > .3 && !low) word(fill(t.late, { m: Math.max(1, Math.ceil(cross[k][e])) }), x, y + U * .17 + (slim ? 21 : 27), 13, o.rgb, 1); });
  word(down ? t.gone : t.machine, mx, my + mr + (slim ? 20 : 26), fs, down ? '255,120,110' : INK, down ? 1 : .8);
  if (alarm > .05) word(t.awake, ex, ey - U * .3 - (slim ? 8 : 14), slim ? 24 : 36, INK, alarm, 'center', 1);
  drawDay();

  if (blind) tell(hhmm(now), t.blind);
  else if (awake && fade > .2) tell(hhmm(now), fill(t.alert, { n: organs.filter((_, k) => reached[k]).length }), true);
  else if (m !== null && m >= 0 && fade > .2) { const got = organs.filter((_, k) => reached[k]).map((o) => o.id); tell(hhmm(now), got.length ? fill(t.spread, { who: names(got) }) : t.drop, true); }
  else if (alone) tell(hhmm(now), fill(t.alone, { who: names(alone.ids) }));
  else tell(hhmm(now), t.quiet);
  const mark = picked ?? e;
  buttons.forEach((b, k) => { const on = String(k === mark); if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on); });
}

let raf = 0, last = 0, visible = true;
function tick(ts) {
  raf = 0;
  const dt = Math.min(.05, (ts - last) / 1000 || .016); last = ts;
  if (calm.matches) { now = day.drops[picked ?? 0] + wakes[picked ?? 0] + 1.6; time = 3; draw(0); return; }
  time += dt;
  let step = speed(now) * dt;
  // do not jump over the start of anything worth slowing down for
  for (const s of [...day.drops.map((d) => d + FROM), ...day.alone.map((a) => a.at - 1.9), day.blind[0] - 1]) if (s > now && now + step > s) step = s - now + .001;
  now += step;
  if (picked !== null && near(now) !== picked) picked = null;
  if (now >= N - 1) now = 0;
  draw(dt);
  if (visible && !document.hidden) raf = requestAnimationFrame(tick);
}
const wake = () => { if (!raf && visible) raf = requestAnimationFrame(tick); };
function size() {
  const r = cv.parentElement; W = r.clientWidth; H = r.clientHeight;
  if (!W || !H) return;
  const d = Math.min(devicePixelRatio || 1, 1.5); cv.width = Math.round(W * d); cv.height = Math.round(H * d);
  slim = W < 620; low = H < 330; const top = low ? 30 : slim ? 44 : 64, bot = low ? 52 : slim ? 62 : 74;
  sx = slim ? W * .43 : Math.min(W * .42, (H - top - bot) * .82); sy = (H - top - bot) / 2; ox = W * .5; oy = top + sy; U = Math.min(sx, sy) * (slim ? .92 : 1);
  draw(0); wake();
}
buttons.forEach((b, k) => b.addEventListener('click', () => { picked = k; now = day.drops[k] + FROM + .8; alarm = 0; if (calm.matches) { raf = 0; } wake(); }));
root.dataset.mode = 'live';
new ResizeObserver(size).observe(cv.parentElement);
new IntersectionObserver((q) => { visible = q.some((x) => x.isIntersecting); wake(); }).observe(cv);
document.addEventListener('visibilitychange', () => { last = 0; wake(); });
calm.addEventListener('change', wake);
document.fonts?.ready.then(() => { if (W) draw(0); });
size();
// entering the screen starts at the next drop, not in the middle of a quiet hour
window.NERVE = { enter: () => { picked = null; now = day.drops[0] - 25; alarm = 0; wake(); } };
}
}
