const refreshMs = 60_000;
const colors = ['#00b559', '#0a7fbe', '#f81018', '#ffd619', '#6b7280'];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function getPathValue(source, path) {
  return path.split('.').reduce((current, key) => current && current[key] !== undefined ? current[key] : undefined, source);
}

function formatNumber(value, digits = 1) {
  return typeof value === 'number' && !Number.isNaN(value) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(value) : '--';
}

function formatPercent(value) {
  return typeof value === 'number' && !Number.isNaN(value) ? `${Math.round(value * 100)}%` : '--';
}

function shortTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value || '') : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function color(index) {
  return colors[index % colors.length];
}

function renderLineChart(target, series, config) {
  const width = 720;
  const height = 230;
  const pad = 26;
  const keys = config.keys;
  const values = series.flatMap((point) => keys.map((key) => Number(point[key] || 0)));
  const max = config.max ?? Math.max(...values, 1);
  const min = config.min ?? Math.min(0, ...values);
  const xStep = series.length > 1 ? (width - pad * 2) / (series.length - 1) : 0;
  const lines = keys.map((key, keyIndex) => {
    const points = series.map((point, index) => {
      const raw = Number(point[key] || 0);
      const x = pad + index * xStep;
      const y = height - pad - ((raw - min) / Math.max(max - min, 1)) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    return `<polyline points="${points}" fill="none" stroke="${color(keyIndex)}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"></polyline>`;
  }).join('');
  const dots = keys.map((key, keyIndex) => series.map((point, index) => {
    const raw = Number(point[key] || 0);
    const x = pad + index * xStep;
    const y = height - pad - ((raw - min) / Math.max(max - min, 1)) * (height - pad * 2);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${color(keyIndex)}"><title>${escapeHtml(key)} ${formatNumber(raw, 4)}</title></circle>`;
  }).join('')).join('');
  const ticks = series.map((point, index) => {
    if (index % Math.ceil(series.length / 4) !== 0 && index !== series.length - 1) return '';
    const x = pad + index * xStep;
    return `<text x="${x.toFixed(1)}" y="${height - 5}" text-anchor="middle">${escapeHtml(shortTime(point.t))}</text>`;
  }).join('');
  const legend = keys.map((key, index) => `<span><i style="background:${color(index)}"></i>${escapeHtml(key)}</span>`).join('');
  target.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(config.title)}"><g class="grid-lines"><line x1="${pad}" y1="${pad}" x2="${pad}" y2="${height - pad}"></line><line x1="${pad}" y1="${height - pad}" x2="${width - pad}" y2="${height - pad}"></line><line x1="${pad}" y1="${height / 2}" x2="${width - pad}" y2="${height / 2}"></line></g>${lines}${dots}<g class="chart-ticks">${ticks}</g></svg><div class="chart-legend">${legend}</div>`;
}

function renderBarChart(target, rows) {
  const max = Math.max(...rows.map((row) => Number(row.value ?? row.viewsLast24h ?? 0)), 1);
  target.innerHTML = rows.map((row, index) => {
    const value = Number(row.value ?? row.viewsLast24h ?? 0);
    return `<div class="bar-row"><span>${escapeHtml(row.label || row.id || row.area)}</span><div class="bar-track"><i style="width:${Math.max(3, value / max * 100)}%;background:${color(index)}"></i></div><b>${formatNumber(value)}</b></div>`;
  }).join('');
}

function renderMiniList(target, rows) {
  target.innerHTML = rows.map((row) => `<div class="mini-row"><strong>${escapeHtml(row.key || row.id)}</strong><span>${escapeHtml(row.health || '')}</span><em>${formatNumber(row.count)}</em></div>`).join('');
}

function renderRows(table, rows, columns, className) {
  table.querySelectorAll(`.${className}`).forEach((row) => row.remove());
  table.insertAdjacentHTML('beforeend', rows.map((row) => `<div class="${className}">${columns.map((column) => `<span>${escapeHtml(column(row))}</span>`).join('')}</div>`).join(''));
}

function renderSnapshot(root, snapshot) {
  root.querySelectorAll('[data-live-value]').forEach((node) => { node.textContent = formatNumber(getPathValue(snapshot, node.dataset.liveValue)); });
  root.querySelectorAll('[data-live-percent]').forEach((node) => { node.textContent = formatPercent(getPathValue(snapshot, node.dataset.livePercent)); });
  document.querySelectorAll('[data-live-updated]').forEach((node) => { node.textContent = snapshot.stale ? 'stale public snapshot' : `Updated ${new Date(snapshot.generatedAt).toLocaleString()}`; });

  renderLineChart(document.querySelector('[data-chart="sloTrend"]'), snapshot.charts?.sloTrend || [], { title: 'SLO trend', keys: ['uptime', 'errorRate'], max: 1, min: 0 });
  renderLineChart(document.querySelector('[data-chart="alertTrend"]'), snapshot.charts?.alertTrend || [], { title: 'Alert trend', keys: ['normal', 'pending', 'firing'] });
  renderLineChart(document.querySelector('[data-chart="signalThroughput"]'), snapshot.charts?.signalThroughput || [], { title: 'Signal throughput', keys: ['logs', 'metrics', 'traces'] });
  renderBarChart(document.querySelector('[data-chart="dashboardUsage"]'), snapshot.charts?.dashboardUsage || []);
  renderMiniList(document.querySelector('[data-list="signalPipelines"]'), snapshot.semanticGroups?.signalPipelines || []);

  const eventsTable = document.querySelector('[data-table="events"]');
  const events = Array.isArray(snapshot.anonymousItems) ? snapshot.anonymousItems : [];
  const message = eventsTable.querySelector('[data-live-message]');
  if (message) message.textContent = events.length ? '' : 'latest public snapshot unavailable';
  renderRows(eventsTable, events, [
    (item) => item.id,
    (item) => item.severity,
    (item) => item.semanticArea,
    (item) => formatNumber(item.count),
    (item) => item.status,
  ], 'live-row five');

  renderRows(document.querySelector('[data-table="dashboards"]'), snapshot.anonymousDashboards || [], [
    (item) => item.id,
    (item) => item.semanticArea,
    (item) => formatNumber(item.panels),
    (item) => formatNumber(item.queries),
    (item) => formatNumber(item.viewsLast24h),
    (item) => item.health,
  ], 'live-row six');

  renderRows(document.querySelector('[data-table="datasources"]'), snapshot.anonymousDatasources || [], [
    (item) => item.id,
    (item) => item.type,
    (item) => item.semanticArea,
    (item) => item.health,
    (item) => formatNumber(item.queryRatePerMinute),
    (item) => item.type,
  ], 'live-row six');
}

async function loadLiveData(root) {
  try {
    const response = await fetch(root.dataset.endpoint, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    renderSnapshot(root, await response.json());
  } catch (error) {
    root.querySelectorAll('[data-live-value], [data-live-percent]').forEach((node) => { node.textContent = '--'; });
    const message = document.querySelector('[data-live-message]');
    if (message) message.textContent = 'latest public snapshot unavailable';
  }
}

document.querySelectorAll('[data-live-root]').forEach((root) => {
  loadLiveData(root);
  window.setInterval(() => loadLiveData(root), refreshMs);
});
