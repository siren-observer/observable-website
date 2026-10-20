const refreshMs = 60_000;
const liveCopyNode = document.getElementById('observable-copy');
const liveCopy = liveCopyNode ? JSON.parse(liveCopyNode.textContent) : {};

function getPathValue(source, path) {
  return path.split('.').reduce((current, key) => current && current[key] !== undefined ? current[key] : undefined, source);
}

function formatNumber(value, digits = 1) {
  return typeof value === 'number' && !Number.isNaN(value)
    ? new Intl.NumberFormat(document.documentElement.lang || 'en', { maximumFractionDigits: digits }).format(value)
    : '--';
}

function formatPercent(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) return '--';
  const pct = value * 100;
  // SLOs live in the 99.x range, so keep two decimals there.
  return `${pct >= 99 && pct < 100 ? pct.toFixed(2) : Math.round(pct)}%`;
}

function setText(selector, value) {
  document.querySelectorAll(selector).forEach((node) => {
    node.textContent = value;
  });
}

function fillLiveValues(root, snapshot) {
  root.querySelectorAll('[data-live-value]').forEach((node) => {
    node.textContent = formatNumber(getPathValue(snapshot, node.dataset.liveValue));
  });
  root.querySelectorAll('[data-live-percent]').forEach((node) => {
    node.textContent = formatPercent(getPathValue(snapshot, node.dataset.livePercent));
  });
  const at = Date.parse(snapshot.generatedAt || '');
  setText('[data-live-updated]', Number.isFinite(at) ? new Date(at).toLocaleString(document.documentElement.lang || undefined, { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' }) : '');
}

function rowValue(row) {
  return Number(row.firing ?? row.critical ?? row.high ?? row.alerts ?? row.warningEvents ?? row.value ?? 0);
}

function renderTrend(rows) {
  const target = document.querySelector('[data-mini-trend]');
  if (!target) return;
  if (!Array.isArray(rows) || rows.length < 2) {
    const empty = document.createElement('p');
    empty.className = 'trend-empty';
    empty.textContent = liveCopy.trendEmpty || 'Live snapshot unavailable';
    target.replaceChildren(empty);
    return;
  }
  const width = 420;
  const height = 120;
  const pad = 8;
  const values = rows.map(rowValue);
  const max = Math.max(...values, 1);
  const step = (width - pad * 2) / values.length;
  const bars = values.map((value, i) => {
    const h = Math.max(2, (value / max) * (height - pad * 2));
    return `<rect x="${(pad + i * step + 1).toFixed(1)}" y="${(height - pad - h).toFixed(1)}" width="${Math.max(1, step - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5"></rect>`;
  }).join('');
  target.innerHTML = `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="alert trend"><line x1="${pad}" x2="${width - pad}" y1="${height - pad}" y2="${height - pad}"></line>${bars}</svg>`;
}

function renderSnapshot(root, snapshot) {
  fillLiveValues(root, snapshot);
  renderTrend(snapshot.charts?.alertTrend || snapshot.charts?.sloTrend);
  const q = snapshot.quality || {};
  const s = snapshot.summary || {};
  const parts = [];
  if (typeof q.sloUptime === 'number') parts.push(`SLO ${formatPercent(q.sloUptime)}`);
  if (typeof s.alertsFiring === 'number') parts.push(`${formatNumber(s.alertsFiring)} firing`);
  if (typeof s.eventsLast24h === 'number') parts.push(`${formatNumber(s.eventsLast24h)} events / 24 h`);
  setText('[data-proof-note]', parts.join(' · '));
  setState(snapshot.stale ? 'stale' : 'live');
}

function setState(state) {
  document.documentElement.dataset.liveStatus = state;
  setText('[data-live-state]', state === 'live' ? liveCopy.stateLive : state === 'stale' ? liveCopy.stateStale : liveCopy.stateDown);
}

async function loadLiveData(root) {
  try {
    const response = await fetch(root.dataset.endpoint, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    renderSnapshot(root, await response.json());
  } catch (error) {
    root.querySelectorAll('[data-live-value], [data-live-percent]').forEach((node) => {
      node.textContent = '--';
    });
    renderTrend([]);
    setText('[data-proof-note]', '');
    setState('down');
  }
}

document.querySelectorAll('[data-live-root]').forEach((root) => {
  loadLiveData(root);
  window.setInterval(() => loadLiveData(root), refreshMs);
});
