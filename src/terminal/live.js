// The first screen: every alert rule that fired in the last hours is one wire, and all of them run into the creature.
// A wire lies flat while its rule is quiet and stands up while it fires. There is nothing to operate.
// Its text comes from live-copy.mjs, embedded in the page by build.mjs. LEGEND is terminal/legend.js.
// When the live interface cannot be read it plays recorded hours instead, and says so.
import { priority, lanes, runAt, since, HOURS } from '../lanes.mjs';
import { fetchView } from '../siren-data.mjs';

const $ = (id) => document.getElementById(id), L = JSON.parse($('live-copy').textContent), fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const SPAN = HOURS * 3600, DELAY = 100, POLL = 30000, NEWS = 300;
const HUE = { critical: '255,70,72', warning: '255,176,32', info: '122,162,214' }, QUIET = '196,150,140', INK = '#050106';
const calm = matchMedia('(prefers-reduced-motion: reduce)'), CREATURE = LEGEND.list.find((m) => m.id === 'tower');
const secs = () => Date.now() / 1000;
const title = (name) => L.rules?.[name] || name.replace(/^(Siren|Re8ch)/, '').replace(/([a-z\d])([A-Z])/g, '$1 $2');

let wide = null, fine = null, data = null, live = false, resting = false, quick = false, sharp = 1.5, pace = 0, drawn = 0, eye = null, hover = null, from = 0, beat = 0;
const life = LEGEND.life(), look = [-1, 0], shown = new Map();
$('v').innerHTML = `<div id="lv"><div class="lvstage"><canvas id="lvmain" role="img"></canvas><p id="lvmsg" role="status"></p></div>
 <div class="lvctl"><span id="lvdot"></span><span id="lvclock"></span><span id="lvsum"></span><span id="lvnotes"></span><span id="lvpolicy"></span><button id="tieropen"></button></div><ul id="lvlist" class="unseen"></ul></div>`;
const cv = $('lvmain'), x = cv.getContext('2d');
$('lvmsg').textContent = L.connecting;
$('lvpolicy').textContent = L.policy;

const panel = document.createElement('dialog');
panel.id = 'tiers';
panel.setAttribute('aria-labelledby', 'tierheading');
panel.innerHTML = '<form method="dialog"><button></button></form><h2 id="tierheading"></h2><p></p><section></section>';
document.body.append(panel);
$('tieropen').textContent = $('tierheading').textContent = L.tiers[0];
panel.querySelector('p').textContent = L.tiers[5];
panel.querySelector('button').textContent = L.tiers[6];
function updatePanel() {
  const rows = data ? firing(edge()) : [];
  const content = panel.querySelector('section');
  content.replaceChildren();
  const source = document.createElement('small');
  source.textContent = $('lvdot').textContent || L.connecting;
  content.append(source);
  for (let i = 0; i < 4; i++) {
    const subset = rows.filter(l => priority(l) === 'P' + i);
    const h = document.createElement('h3');
    h.textContent = 'P' + i + ' · ' + L.tiers[i + 1] + ' (' + (data ? subset.length : '—') + ')';
    content.append(h);
    for (const l of subset) {
      const row = document.createElement('div');
      row.textContent = title(l.name) + ' · ' + new Date(since(l, edge()) * 1000).toISOString().slice(11,16) + ' UTC';
      content.append(row);
    }
  }
}
$('tieropen').onclick = () => { updatePanel(); panel.showModal(); };

// ---- the readings: six hours in steps of five minutes, the last hour of it minute by minute
let timer = 0, turn = 0;
async function connect() {
  const me = ++turn; clearTimeout(timer);
  try {
    const old = !wide || secs() - wide.window.end > 1500, [a, b] = await Promise.all([old ? fetchView('alerts', '6h') : wide, fetchView('alerts', '1h')]);
    if (!b.window || secs() - b.window.end > 1800) throw new Error('nothing recent');
    if (me !== turn) return;
    if (!live || b.window.end !== fine?.window.end) beat = performance.now();
    wide = a; fine = b; live = true; data = lanes([a, b]);
  } catch {
    if (me !== turn) return;
    // a missed answer leaves the picture as it is; without any, the recorded hours play
    if (!data) try { data = lanes([await (await fetch(L.recording)).json()]); from = secs(); } catch { $('lvmsg').textContent = L.nothing; }
  }
  if (data) { $('lvmsg').textContent = ''; list(); if (panel.open) updatePanel(); }
  if (!document.hidden) timer = setTimeout(connect, live ? POLL : POLL * 4);
}
// the moment at the right edge. The recording runs through its last three hours in a minute, over and over
const edge = () => {
  if (live) return Math.min(secs() - DELAY, data.times.at(-1));
  const end = data.times.at(-1);
  return calm.matches ? end : end - 10800 + Math.min(10800, ((secs() - from) % 66) * 180);
};
const firing = (t) => data.lanes.filter((l) => runAt(l, t));

function list() {
  const on = firing(edge());
  $('lvlist').replaceChildren(...on.map((l) => { const li = document.createElement('li'); li.textContent = `${L.level[l.severity]}: ${title(l.name)}`; return li; }));
}
function text(t) {
  const active = firing(t), on = active.filter(l => l.severity !== 'info'), late = live && secs() - data.times.at(-1) > 420, crit = on.filter((l) => l.severity === 'critical');
  $('lvdot').className = live && !late ? 'live' : ''; $('lvdot').textContent = live ? (late ? L.late : L.live) : fill(L.recorded, { day: new Date(t * 1000).toISOString().slice(0, 10) });
  $('lvclock').textContent = new Date((live ? secs() : t) * 1000).toISOString().slice(11, live ? 19 : 16) + ' UTC';
  $('lvsum').textContent = on.length ? fill(L.firing, { n: on.length }) + (crit.length ? fill(L.critical, { n: crit.length }) : '') : L.silent;
  $('lvnotes').textContent = fill(L.notes, { n: active.length - on.length });
  cv.setAttribute('aria-label', fill(L.aria, { n: data.lanes.length, h: HOURS }));
}

// ---- the picture. U = pixels per scene unit, c = where the creature stands, E = the x of "now"
const place = (W, H) => { const slim = W < 700, top = slim ? H * .3 : 0, U = (H - top) / 1000, c = W - U * (slim ? 230 : 400); return { slim, top, U, c, E: slim ? W * .62 : c - U * 330 }; };
function scene(dt) {
  const W = cv.clientWidth, H = cv.clientHeight, r = Math.min(devicePixelRatio || 1, sharp); if (!W || !H) return;
  if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); }
  const { slim, top, U, c: cx, E } = place(W, H), still = calm.matches, t1 = data ? edge() : 0, t0 = t1 - SPAN, X = (t) => (t - t0) / SPAN * E;
  const intro = document.querySelector('.intro'), y0 = (getComputedStyle(intro).position === 'absolute' ? intro.offsetTop + intro.offsetHeight : 0) + 30, y1 = H * (slim ? .9 : .8);
  const all = data?.lanes || [], gap = Math.min(slim ? 34 : 46, (y1 - y0) / Math.max(1, all.length)), base = (i) => y0 + gap * (i + 1);
  const size = Math.max(10, Math.min(slim ? 12 : 14, gap * .5)), loud = all.filter((l) => l.severity === 'critical' && runAt(l, t1)), fresh = loud.some((l) => t1 - since(l, t1) < NEWS);
  // asleep, on its feet while something critical fires, fully awake when that is new
  const goal = quick || fresh ? 1 : loud.some((l) => l.share < .9) ? .58 : loud.length ? .3 : 0;
  if (still) { life.up = goal; life.hit = null; } else LEGEND.step(life, goal, quick ? dt * 6 : dt);
  const first = all.findIndex((l) => runAt(l, t1)), ay = first < 0 ? y1 : base(first), dx = E - cx, dy = ay - top - U * 230, dl = Math.hypot(dx, dy) || 1;
  if (!still) { look[0] += (dx / dl - look[0]) * .15; look[1] += (dy / dl - look[1]) * .15; }
  const pulse = (performance.now() - beat) / 1600;

  const chart = (plug) => {
    x.setTransform(r, 0, 0, r, 0, 0); x.lineJoin = x.lineCap = 'round';
    const px = plug[0] / r, py = plug[1] / r, wires = all.map((lane, i) => {
      const run = runAt(lane, t1), top2 = Math.max(1, ...lane.v), y = base(i), up = (v) => (v ? gap * (.34 + .3 * Math.asinh(v) / Math.asinh(top2)) : 0);
      // where it stands at "now", eased so that a wire rises and falls instead of jumping
      const k = data.times.findLastIndex((t) => t <= t1), want = up(lane.v[k] || 0), was = shown.get(lane.name) ?? want, h = still ? want : was + (want - was) * (1 - Math.exp(-dt * 5)); shown.set(lane.name, h);
      return { lane, i, y, up, h, on: !!run, rgb: HUE[lane.severity], k, hot: hover?.i === i };
    });
    // one that is on nearly all the time is background, so it is filled more faintly. Quiet wires first, so that the firing ones cross over them
    for (const w of [...wires].sort((a, b) => a.on - b.on || a.hot - b.hot)) {
      const { lane, y, up, h, on, rgb } = w, pts = [];
      for (let i = 0; i <= w.k; i += 1) { const t = data.times[i], v = up(lane.v[i]), last = pts.at(-1); if (t < t0 - 600) continue; if (last && last[1] !== y - v) pts.push([X(t), last[1]]); if (!last || last[1] !== y - v) pts.push([X(t), y - v]); }
      if (!pts.length) pts.push([0, y]);
      pts.push([E, pts.at(-1)[1]], [E, y - h]);
      x.save(); x.beginPath(); x.rect(0, 0, E + 2, H); x.clip();
      x.beginPath(); x.moveTo(pts[0][0], y); for (const p of pts) x.lineTo(...p); x.lineTo(E, y); x.closePath(); x.fillStyle = `rgba(${rgb},${lane.share > .9 ? .13 : .34})`; x.fill();
      x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.strokeStyle = INK; x.lineWidth = 5; x.stroke();
      // the wire itself is dim where the rule was quiet and coloured where it fired
      for (let i = 1; i < pts.length; i += 1) { const a = pts[i - 1], b = pts[i], flat = a[1] === y && b[1] === y; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.strokeStyle = flat ? `rgba(${QUIET},${w.hot ? .9 : .42})` : `rgba(${rgb},${on || w.hot ? 1 : .8})`; x.lineWidth = flat ? 1.3 : 2.2; x.stroke(); }
      x.restore();
      // from "now" it hangs slack and runs into the creature
      const s = Math.max(y - h, py) + U * (30 + (w.i % 5) * 16), B = [[E, y - h], [E + (px - E) * .35, y - h + (s - y + h) * .5], [E + (px - E) * .65, s], [px, py]];
      x.beginPath(); x.moveTo(...B[0]); x.bezierCurveTo(...B[1], ...B[2], ...B[3]); x.strokeStyle = INK; x.lineWidth = on ? 6 : 3; x.stroke(); x.strokeStyle = on ? `rgb(${rgb})` : `rgba(${QUIET},.3)`; x.lineWidth = on ? 2.2 : 1; x.stroke();
      if (!on) continue;
      if (pulse < 1 && !still) { const q = pulse, b = (i) => (1 - q) ** 3 * B[0][i] + 3 * (1 - q) ** 2 * q * B[1][i] + 3 * (1 - q) * q * q * B[2][i] + q ** 3 * B[3][i], g = x.createRadialGradient(b(0), b(1), 0, b(0), b(1), 16); g.addColorStop(0, '#fff'); g.addColorStop(.3, `rgb(${rgb})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(b(0) - 16, b(1) - 16, 32, 32); }
      x.fillStyle = INK; x.beginPath(); x.arc(E, y - h, 6, 0, 7); x.fill(); x.fillStyle = `rgb(${rgb})`; x.beginPath(); x.arc(E, y - h, 3.5, 0, 7); x.fill();
    }
    x.textAlign = 'left'; x.lineWidth = 4; x.strokeStyle = '#050106d9';
    for (const { lane, y, on, hot } of wires) { x.font = `${on ? 600 : 400} ${size}px Inter,"PingFang SC","Microsoft YaHei",system-ui,sans-serif`; const s = title(lane.name), l = slim ? 16 : 28; x.strokeText(s, l, y - gap * .2, E - l - 8); x.fillStyle = on || hot ? '#fff3ec' : '#b08f89'; x.fillText(s, l, y - gap * .2, E - l - 8); }
  };
  x.setTransform(1, 0, 0, 1, 0, 0);
  const at = LEGEND.draw(x, CREATURE, { W: cv.width, H: cv.height, top: top * r, t: still ? 2.6 : performance.now() / 1000, up: life.up, hit: life.hit, beat: pulse > .9 && pulse < 1.1 ? 1 : 0, look, still, cx: cx / W, chart: data ? chart : undefined }).map((v) => v / r);
  eye = [at[0], at[1] + U * 12, U * 58];
  x.setTransform(r, 0, 0, r, 0, 0);
  if (!data) return;
  // a few clock marks, and what the wire under the pointer was doing
  x.font = '12px Inter,"PingFang SC",system-ui,sans-serif'; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = '#050106cc'; x.fillStyle = '#d3aca6';
  const mark = slim ? 7200 : 3600; for (let t = Math.ceil(t0 / mark) * mark; t < t1; t += mark) { const q = X(t); if (q > 24 && q < E - 24) { const s = new Date(t * 1000).toISOString().slice(11, 16); x.strokeText(s, q, H - 10); x.fillText(s, q, H - 10); } }
  const lane = hover && all[hover.i]; if (!lane) return;
  const run = runAt(lane, t0 + hover.f * SPAN), hm = (t) => new Date(t * 1000).toISOString().slice(11, 16);
  const s = run && lane.severity === 'info' ? L.level.info : run ? fill(run.to && run.to <= t1 ? L.ran : L.runs, { a: hm(run.from), b: run.to ? hm(run.to) : '' }) : L.quiet;
  x.font = '600 13px Inter,"PingFang SC",system-ui,sans-serif'; const w = x.measureText(s).width + 20, q = Math.max(8, Math.min(E - w, hover.f * E - w / 2)), y = base(hover.i) + 5; x.fillStyle = INK; x.fillRect(q, y, w, 24); x.fillStyle = `rgb(${HUE[lane.severity]})`; x.fillRect(q, y + 22, w, 2); x.textAlign = 'left'; x.fillStyle = '#fff3ec'; x.fillText(s, q + 10, y + 16);
}
let slow = 0;
// 30 frames a second are enough for a film; a machine that cannot keep up gets fewer pixels
function frame() {
  if (calm.matches) setTimeout(frame, 1000); else requestAnimationFrame(frame);
  const n = performance.now(), dt = n - drawn; if (dt < 30 || resting) return;
  drawn = n; if (dt < 400) { pace += (dt - pace) * .05; if (pace > 60 && sharp > 1) { sharp = 1; pace = 0; } }
  scene(Math.min(dt, 100) / 1000);
  if (data && n - slow > 250) { slow = n; text(edge()); }
}
cv.addEventListener('pointermove', (e) => {
  if (!data) return;
  const b = cv.getBoundingClientRect(), W = cv.clientWidth, H = cv.clientHeight, { slim, E } = place(W, H), intro = document.querySelector('.intro');
  const y0 = (getComputedStyle(intro).position === 'absolute' ? intro.offsetTop + intro.offsetHeight : 0) + 30, gap = Math.min(slim ? 34 : 46, (H * (slim ? .9 : .8) - y0) / Math.max(1, data.lanes.length)), i = Math.floor((e.clientY - b.top - y0) / gap), f = (e.clientX - b.left) / E;
  hover = f >= 0 && f <= 1 && i >= 0 && i < data.lanes.length ? { i, f } : null;
});
cv.addEventListener('pointerleave', () => { hover = null; });
// for home.js: where the mouth is, stop drawing while another screen shows, and wake up at once
window.LIVE = { eye: () => eye && [...eye], rest: (v) => { resting = v; }, wake: (v) => { quick = v; } };
document.addEventListener('visibilitychange', () => { if (!document.hidden) connect(); });
frame(); connect();
