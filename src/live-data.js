const refreshMs = 60_000;
let lastSnapshot = null;

function product() {
  return document.documentElement.dataset.product || document.body.dataset.product || 'registry';
}

function getPathValue(source, path) {
  return path.split('.').reduce((current, key) => current && current[key] !== undefined ? current[key] : undefined, source);
}

function formatNumber(value, digits = 1) {
  return typeof value === 'number' && !Number.isNaN(value)
    ? new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(value)
    : '--';
}

function formatPercent(value) {
  return typeof value === 'number' && !Number.isNaN(value) ? `${Math.round(value * 100)}%` : '--';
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
  root.querySelectorAll('[data-live-text]').forEach((node) => {
    node.textContent = getPathValue(snapshot, node.dataset.liveText) || '--';
  });
  setText('[data-live-updated]', snapshot.stale ? 'stale public snapshot' : `Updated ${new Date(snapshot.generatedAt).toLocaleString()}`);
}

function renderRing(value) {
  const ratio = Math.max(0, Math.min(1, Number(value) || 0));
  const circumference = 2 * Math.PI * 44;
  document.querySelectorAll('[data-compliance-ring]').forEach((ring) => {
    if (!ring.querySelector('svg')) {
      ring.innerHTML = '<svg viewBox="0 0 120 120"><circle class="track" cx="60" cy="60" r="44"></circle><circle class="value" cx="60" cy="60" r="44"></circle></svg><strong>--</strong>';
    }
    const circle = ring.querySelector('.value');
    const label = ring.querySelector('strong');
    if (circle) {
      circle.style.strokeDasharray = `${circumference}`;
      circle.style.strokeDashoffset = `${circumference * (1 - ratio)}`;
    }
    if (label) label.textContent = formatPercent(ratio);
  });
}

function renderTrend(rows) {
  const target = document.querySelector('[data-mini-trend]');
  if (!target) return;
  if (!rows?.length) {
    target.innerHTML = '<p>latest public snapshot unavailable</p>';
    return;
  }
  const width = 620;
  const height = 160;
  const pad = 18;
  const series = rows.map((row) => Number(row.critical || row.high || row.firing || row.warningEvents || row.scans || 0));
  const max = Math.max(...series, 1);
  const points = series.map((value, index) => {
    const x = pad + (index / Math.max(1, series.length - 1)) * (width - pad * 2);
    const y = height - pad - (value / max) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  target.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="lightweight live trend">
      <defs>
        <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="currentColor" stop-opacity=".24"></stop>
          <stop offset="100%" stop-color="currentColor" stop-opacity="0"></stop>
        </linearGradient>
      </defs>
      <polyline points="${points}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"></polyline>
      <polygon points="${pad},${height - pad} ${points} ${width - pad},${height - pad}" fill="url(#trendFill)"></polygon>
    </svg>`;
}

function renderRegistry(snapshot) {
  renderRing(snapshot.quality?.supplyChainScore || snapshot.summary?.scanCoverage || 0);
  renderTrend(snapshot.charts?.severityDistribution || snapshot.charts?.releaseActivity || []);
  setText('[data-proof-note]', `${formatPercent(snapshot.summary?.scanCoverage)} scanned, ${formatPercent(snapshot.summary?.signedCoverage)} signed, ${formatPercent(snapshot.summary?.sbomCoverage)} with SBOM.`);
}

function renderCluster(snapshot) {
  renderRing(snapshot.quality?.readiness || 0);
  setText('[data-proof-note]', `${formatNumber(snapshot.summary?.nodes)} nodes, ${formatNumber(snapshot.summary?.workloads)} workloads, ${formatNumber(snapshot.quality?.warningEvents)} warnings in the public window.`);
}

function renderObservable(snapshot) {
  renderRing(snapshot.quality?.incidentResponseScore || snapshot.quality?.sloUptime || 0);
  renderTrend(snapshot.charts?.alertTrend || snapshot.charts?.sloTrend || []);
  setText('[data-proof-note]', `${formatPercent(snapshot.quality?.sloUptime)} SLO with ${formatNumber(snapshot.summary?.alertsFiring)} firing alert and ${formatNumber(snapshot.summary?.eventsLast24h)} recent ops events.`);
}

function renderSnapshot(root, snapshot) {
  lastSnapshot = snapshot;
  fillLiveValues(root, snapshot);
  if (product() === 'cluster') renderCluster(snapshot);
  else if (product() === 'observable') renderObservable(snapshot);
  else renderRegistry(snapshot);
  document.querySelectorAll('[data-live-state]').forEach((node) => {
    node.textContent = snapshot.stale ? 'Snapshot stale' : 'Live public snapshot';
  });
}

async function loadLiveData(root) {
  try {
    const response = await fetch(root.dataset.endpoint, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    renderSnapshot(root, await response.json());
  } catch (error) {
    root.querySelectorAll('[data-live-value], [data-live-percent], [data-live-text]').forEach((node) => {
      node.textContent = '--';
    });
    setText('[data-live-state]', 'latest public snapshot unavailable');
    setText('[data-proof-note]', 'latest public snapshot unavailable');
  }
}

window.addEventListener('re8ch-theme-change', () => {
  if (lastSnapshot) renderSnapshot(document.querySelector('[data-live-root]'), lastSnapshot);
});

document.querySelectorAll('[data-live-root]').forEach((root) => {
  loadLiveData(root);
  window.setInterval(() => loadLiveData(root), refreshMs);
});
