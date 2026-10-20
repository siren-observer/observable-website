// Signal timeline console (hero) and incident replay. Both are illustrative:
// the data is generated here, never read from the private cluster.
const copyNode = document.getElementById('observable-copy');
const copy = copyNode ? JSON.parse(copyNode.textContent) : {};
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const svgNS = 'http://www.w3.org/2000/svg';

const POINTS = 60; // 30 minutes at 30 s
const INCIDENT = { start: 33, peak: 38, end: 47, alert: 35 };

function noise(i, seed) {
  const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function intensity(i) {
  if (i < INCIDENT.start || i > INCIDENT.end) return 0;
  if (i <= INCIDENT.peak) return (i - INCIDENT.start) / (INCIDENT.peak - INCIDENT.start);
  return Math.max(0, 1 - (i - INCIDENT.peak) / (INCIDENT.end - INCIDENT.peak));
}

const series = Array.from({ length: POINTS }, (_, i) => {
  const k = intensity(i);
  return {
    latency: Math.round(112 + noise(i, 1) * 22 + k * 560),
    errors: +(0.15 + noise(i, 2) * 0.2 + k * 5.6).toFixed(2),
  };
});

function clock(i) {
  const base = new Date(Date.UTC(2026, 0, 1, 14, 0, 0) + i * 30_000);
  return `${String(base.getUTCHours()).padStart(2, '0')}:${String(base.getUTCMinutes()).padStart(2, '0')}:${String(base.getUTCSeconds()).padStart(2, '0')}`;
}

function el(tag, attrs = {}, parent) {
  const node = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (parent) parent.appendChild(node);
  return node;
}

function traceFor(i) {
  const k = intensity(i);
  const db = Math.round(18 + noise(i, 3) * 8 + k * 520);
  const pay = db + Math.round(14 + noise(i, 4) * 6);
  const api = pay + Math.round(22 + noise(i, 5) * 6);
  const total = api + Math.round(8 + noise(i, 6) * 4);
  return {
    id: `tr-${(Math.floor(noise(i, 7) * 0xffffff)).toString(16).padStart(6, '0')}`,
    total,
    spans: [
      { name: 'gateway', start: 0, dur: total, depth: 0 },
      { name: 'checkout-api', start: 4, dur: api, depth: 1 },
      { name: 'cache.get', start: 6, dur: 3 + Math.round(noise(i, 8) * 3), depth: 2 },
      { name: 'payment-svc', start: 12, dur: pay, depth: 2 },
      { name: 'db.query', start: 18, dur: db, depth: 3, hot: k > 0.25 },
    ],
  };
}

function logsFor(i) {
  const k = intensity(i);
  const rows = [];
  rows.push(['info', 'gateway', `POST /checkout 200 ${series[i].latency}ms`]);
  if (k > 0.25) rows.push(['error', 'payment-svc', `connection pool exhausted (max=50, waiting=${Math.round(40 + k * 172)})`]);
  if (k > 0.1) rows.push(['warn', 'checkout-api', `upstream payment-svc slow: ${Math.round(series[i].latency * 0.9)}ms`]);
  if (i >= INCIDENT.alert && i <= INCIDENT.end && k > 0.2) rows.push(['alert', 'siren', 'SLO burn: checkout p95 > 400ms']);
  if (i > INCIDENT.end && i < INCIDENT.end + 4) rows.push(['info', 'siren', 'alert resolved: checkout p95 back under 150ms']);
  if (rows.length < 4) rows.push(['info', 'checkout-api', `order placed · ${Math.round(18 + noise(i, 9) * 9)} items/s`]);
  if (rows.length < 4) rows.push(['debug', 'cache', `hit ratio ${(95 + noise(i, 10) * 3).toFixed(1)}%`]);
  return rows.slice(0, 4);
}

function span(className, text) {
  const node = document.createElement('span');
  if (className) node.className = className;
  node.textContent = text;
  return node;
}

function startConsole(root) {
  const chart = root.querySelector('[data-console-chart]');
  const traceBox = root.querySelector('[data-console-trace]');
  const traceId = root.querySelector('[data-console-trace-id]');
  const logBox = root.querySelector('[data-console-logs]');
  const timeBox = root.querySelector('[data-console-time]');
  const W = 640;
  const H = 220;
  const pad = { l: 40, r: 12, t: 14, b: 22 };
  const errH = 46;
  const lineH = H - pad.t - pad.b - errH - 10;
  const maxLat = 800;
  const maxErr = 8;
  const x = (i) => pad.l + (i / (POINTS - 1)) * (W - pad.l - pad.r);
  const yLat = (v) => pad.t + lineH - (v / maxLat) * lineH;
  const errBase = H - pad.b;

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img' }, chart);
  el('rect', { class: 'incident-band', x: x(INCIDENT.start), y: pad.t, width: x(INCIDENT.end) - x(INCIDENT.start), height: H - pad.t - pad.b }, svg);
  [0, 200, 400, 600, 800].forEach((v) => {
    el('line', { class: 'grid', x1: pad.l, x2: W - pad.r, y1: yLat(v), y2: yLat(v) }, svg);
    const label = el('text', { class: 'axis', x: pad.l - 6, y: yLat(v) + 3, 'text-anchor': 'end' }, svg);
    label.textContent = v ? `${v}` : '0 ms';
  });
  el('line', { class: 'grid', x1: pad.l, x2: W - pad.r, y1: errBase, y2: errBase }, svg);
  const barW = (W - pad.l - pad.r) / POINTS - 2;
  series.forEach((p, i) => {
    const h = Math.max(1.5, (p.errors / maxErr) * errH);
    el('rect', { class: `err-bar${p.errors > 2 ? ' hot' : ''}`, x: x(i) - barW / 2, y: errBase - h, width: barW, height: h, rx: 1 }, svg);
  });
  el('polyline', { class: 'lat-line', points: series.map((p, i) => `${x(i).toFixed(1)},${yLat(p.latency).toFixed(1)}`).join(' ') }, svg);
  el('line', { class: 'threshold', x1: pad.l, x2: W - pad.r, y1: yLat(400), y2: yLat(400) }, svg);
  const alertX = x(INCIDENT.alert);
  el('line', { class: 'alert-mark', x1: alertX, x2: alertX, y1: pad.t, y2: errBase }, svg);
  const alertLabel = el('text', { class: 'alert-label', x: alertX + 5, y: pad.t + 10 }, svg);
  alertLabel.textContent = copy.alertMark || 'Alert fired';
  [0, 20, 40, 59].forEach((i) => {
    const label = el('text', { class: 'axis', x: x(i), y: H - 6, 'text-anchor': i === 0 ? 'start' : i === 59 ? 'end' : 'middle' }, svg);
    label.textContent = clock(i).slice(0, 5);
  });
  const cursor = el('g', { class: 'cursor' }, svg);
  const cursorLine = el('line', { y1: pad.t, y2: errBase }, cursor);
  const cursorDot = el('circle', { r: 4 }, cursor);
  const readout = document.createElement('div');
  readout.className = 'readout';
  chart.appendChild(readout);

  let index = INCIDENT.peak;
  let pinned = false;
  let last = -1;

  function render(i) {
    index = Math.max(0, Math.min(POINTS - 1, Math.round(i)));
    if (index === last) return;
    last = index;
    const p = series[index];
    const cx = x(index);
    cursorLine.setAttribute('x1', cx);
    cursorLine.setAttribute('x2', cx);
    cursorDot.setAttribute('cx', cx);
    cursorDot.setAttribute('cy', yLat(p.latency));
    const stamp = document.createElement('strong');
    stamp.textContent = clock(index);
    readout.replaceChildren(stamp, span('', `${copy.legendLatency || 'p95'} ${p.latency} ms`), span('', `${copy.legendErrors || 'Errors'} ${p.errors}%`));
    readout.classList.toggle('hot', intensity(index) > 0.25);
    chart.setAttribute('aria-valuenow', index);
    chart.setAttribute('aria-valuetext', `${clock(index)}, ${p.latency} ms, ${p.errors}%`);

    const trace = traceFor(index);
    traceId.textContent = `${trace.id} · ${trace.total} ms`;
    traceBox.replaceChildren(...trace.spans.map((item) => {
      const row = document.createElement('div');
      row.className = `span-row${item.hot ? ' hot' : ''}`;
      row.style.setProperty('--depth', item.depth);
      const left = (item.start / trace.total) * 100;
      const width = Math.max(1.5, (item.dur / trace.total) * 100);
      const track = span('span-track', '');
      const bar = document.createElement('i');
      bar.style.insetInlineStart = `${left.toFixed(1)}%`;
      bar.style.width = `${Math.min(width, 100 - left).toFixed(1)}%`;
      track.appendChild(bar);
      row.append(span('span-name', item.name), track, span('span-dur', `${item.dur} ms`));
      return row;
    }));

    timeBox.textContent = clock(index);
    logBox.replaceChildren(...logsFor(index).map(([level, source, message]) => {
      const li = document.createElement('li');
      li.className = `log-${level}`;
      li.append(span('lvl', level), span('src', source), span('msg', message));
      return li;
    }));
  }

  function fromEvent(event) {
    const rect = chart.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * W;
    return ((px - pad.l) / (W - pad.l - pad.r)) * (POINTS - 1);
  }

  chart.addEventListener('pointermove', (event) => { pinned = true; render(fromEvent(event)); });
  chart.addEventListener('pointerdown', (event) => { pinned = true; render(fromEvent(event)); });
  chart.addEventListener('pointerleave', () => { pinned = false; });
  chart.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[event.key];
    if (event.key === 'Home') render(0);
    else if (event.key === 'End') render(POINTS - 1);
    else if (step) render(index + step);
    else return;
    pinned = true;
    event.preventDefault();
  });
  chart.addEventListener('blur', () => { pinned = false; });

  render(index);
  if (reduceMotion) return;
  // Idle sweep: walk the cursor through the incident window and back.
  let t = 0;
  window.setInterval(() => {
    if (pinned || document.hidden) return;
    t += 1;
    const span = INCIDENT.end + 6 - (INCIDENT.start - 6);
    const phase = t % (span * 2);
    render(INCIDENT.start - 6 + (phase < span ? phase : span * 2 - phase));
  }, 650);
}

function startReplay(root) {
  const scenarios = copy.scenarios || [];
  if (!scenarios.length) return;
  const list = root.querySelector('[data-scenario-list]');
  const stepsBox = root.querySelector('[data-replay-steps]');
  const toggle = root.querySelector('[data-replay-toggle]');
  const kpis = { detect: root.querySelector('[data-kpi="detect"]'), resolve: root.querySelector('[data-kpi="resolve"]'), signals: root.querySelector('[data-kpi="signals"]') };
  let current = 0;
  let shown = 0;
  let playing = !reduceMotion;
  let timer = null;

  const tabs = scenarios.map((scenario, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'tab');
    button.textContent = scenario.label;
    button.addEventListener('click', () => select(i, true));
    list.appendChild(button);
    return button;
  });

  function paint() {
    const scenario = scenarios[current];
    [...stepsBox.children].forEach((li, i) => {
      li.classList.toggle('shown', i < shown);
      li.classList.toggle('latest', i === shown - 1);
    });
    const done = shown >= scenario.steps.length;
    kpis.detect.textContent = shown > scenario.steps.findIndex((s) => s[1] === 'alert') ? scenario.detect : '--';
    kpis.resolve.textContent = done ? scenario.resolve : '--';
    kpis.signals.textContent = done ? scenario.signals : '--';
    toggle.textContent = done ? copy.replayRestart || 'Restart' : playing ? copy.replayPause || 'Pause' : copy.replayPlay || 'Play';
  }

  function schedule() {
    window.clearTimeout(timer);
    if (!playing) return;
    const scenario = scenarios[current];
    if (shown >= scenario.steps.length) { playing = false; paint(); return; }
    timer = window.setTimeout(() => { shown += 1; paint(); schedule(); }, shown === 0 ? 300 : 1300);
  }

  function select(i, play) {
    current = i;
    const scenario = scenarios[i];
    tabs.forEach((tab, j) => { tab.classList.toggle('active', j === i); tab.setAttribute('aria-selected', j === i ? 'true' : 'false'); });
    stepsBox.replaceChildren(...scenario.steps.map(([time, kind, text], j) => {
      const li = document.createElement('li');
      li.className = `step step-${kind}`;
      const stamp = document.createElement('time');
      stamp.textContent = time.startsWith('−') ? time : `+${time}`;
      const body = document.createElement('p');
      body.textContent = text;
      li.append(stamp, span('kind', copy.kinds?.[kind] || kind), body);
      li.addEventListener('click', () => { playing = false; shown = j + 1; paint(); schedule(); });
      return li;
    }));
    shown = reduceMotion || !play ? scenario.steps.length : 0;
    playing = !reduceMotion && play;
    paint();
    schedule();
  }

  toggle.addEventListener('click', () => {
    const scenario = scenarios[current];
    if (shown >= scenario.steps.length) { shown = 0; playing = true; }
    else playing = !playing;
    paint();
    schedule();
  });

  select(0, false);
  // Start playing the first time the section scrolls into view.
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { observer.disconnect(); select(current, true); }
    }, { threshold: 0.4 });
    observer.observe(root);
  }
}

document.querySelectorAll('[data-console]').forEach(startConsole);
document.querySelectorAll('[data-replay]').forEach(startReplay);
