const refreshMs = 60_000;
const chartInstances = new Map();
let lastSnapshot = null;
let lastRoot = null;

const productPalettes = {
  registry: ['#7b4dff', '#0a7fbe', '#00b559', '#ffd619', '#f81018'],
  cluster: ['#28d878', '#0a7fbe', '#ffd619', '#f81018', '#7b4dff'],
  observable: ['#2c91ff', '#7b4dff', '#00b559', '#ffd619', '#f81018'],
};

function product() {
  return document.documentElement.dataset.product || document.body.dataset.product || 'registry';
}

function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function palette() {
  return productPalettes[product()] || productPalettes.registry;
}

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

function formatBytes(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) return '--';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = value;
  let index = 0;
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024;
    index += 1;
  }
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: size >= 10 ? 0 : 1 }).format(size)} ${units[index]}`;
}

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function baseChartOption() {
  const theme = currentTheme();
  return {
    color: palette(),
    backgroundColor: 'transparent',
    textStyle: { color: cssVar('--muted'), fontFamily: 'Inter, system-ui, sans-serif' },
    tooltip: { trigger: 'axis', backgroundColor: theme === 'dark' ? '#101b2b' : '#ffffff', borderColor: cssVar('--line'), textStyle: { color: cssVar('--ink') } },
    grid: { left: 36, right: 18, top: 28, bottom: 34, containLabel: true },
    legend: { bottom: 0, textStyle: { color: cssVar('--muted'), fontWeight: 700 } },
    xAxis: { axisLine: { lineStyle: { color: cssVar('--line') } }, axisLabel: { color: cssVar('--muted') }, splitLine: { show: false } },
    yAxis: { axisLine: { lineStyle: { color: cssVar('--line') } }, axisLabel: { color: cssVar('--muted') }, splitLine: { lineStyle: { color: cssVar('--line') } } },
  };
}

function chart(target, option) {
  if (!target) return;
  if (!window.echarts) {
    target.innerHTML = '<div class="chart-fallback">ECharts CDN unavailable. latest public snapshot unavailable for chart rendering.</div>';
    return;
  }
  let instance = chartInstances.get(target);
  if (!instance) {
    instance = window.echarts.init(target, null, { renderer: 'canvas' });
    chartInstances.set(target, instance);
  }
  instance.setOption(option, true);
}

function lineChart(target, series, keys, names, options = {}) {
  const base = baseChartOption();
  chart(target, {
    ...base,
    tooltip: { ...base.tooltip, trigger: 'axis' },
    xAxis: { ...base.xAxis, type: 'category', boundaryGap: false, data: series.map((p) => new Date(p.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })) },
    yAxis: { ...base.yAxis, type: 'value', min: options.min, max: options.max, axisLabel: { ...base.yAxis.axisLabel, formatter: options.percent ? (v) => `${Math.round(v * 100)}%` : undefined } },
    series: keys.map((key, index) => ({ name: names?.[index] || key, type: 'line', smooth: true, symbolSize: 6, areaStyle: options.area ? { opacity: 0.12 } : undefined, data: series.map((p) => Number(p[key] || 0)) })),
  });
}

function barChart(target, rows, labelKey = 'label', valueKey = 'value') {
  const base = baseChartOption();
  chart(target, {
    ...base,
    tooltip: { ...base.tooltip, trigger: 'axis' },
    xAxis: { ...base.xAxis, type: 'category', data: rows.map((row) => row[labelKey] || row.id || row.key || row.severity || row.area) },
    yAxis: { ...base.yAxis, type: 'value' },
    series: [{ name: 'value', type: 'bar', borderRadius: [6, 6, 0, 0], data: rows.map((row) => Number(row[valueKey] ?? row.count ?? row.viewsLast24h ?? 0)) }],
  });
}

function pieChart(target, rows, nameKey = 'label', valueKey = 'value') {
  chart(target, {
    ...baseChartOption(),
    tooltip: { trigger: 'item' },
    legend: { bottom: 0, textStyle: { color: cssVar('--muted'), fontWeight: 700 } },
    series: [{ type: 'pie', radius: ['46%', '72%'], center: ['50%', '44%'], label: { color: cssVar('--muted') }, data: rows.map((row) => ({ name: row[nameKey] || row.severity || row.key, value: Number(row[valueKey] ?? row.count ?? 0) })) }],
  });
}

function radarChart(target, indicators, values, name) {
  chart(target, {
    ...baseChartOption(),
    tooltip: { trigger: 'item' },
    radar: { indicator: indicators, radius: '62%', splitLine: { lineStyle: { color: cssVar('--line') } }, axisLine: { lineStyle: { color: cssVar('--line') } }, splitArea: { areaStyle: { color: ['transparent', 'rgba(127,127,127,.04)'] } }, axisName: { color: cssVar('--muted') } },
    series: [{ type: 'radar', data: [{ name, value: values, areaStyle: { opacity: 0.18 } }] }],
  });
}

function sankeyChart(target, nodes, links) {
  chart(target, {
    ...baseChartOption(),
    tooltip: { trigger: 'item' },
    series: [{ type: 'sankey', layoutIterations: 32, nodeWidth: 14, nodeGap: 10, label: { color: cssVar('--ink'), fontWeight: 800 }, lineStyle: { color: 'gradient', curveness: 0.5, opacity: 0.42 }, data: nodes, links }],
  });
}

function graphChart(target, nodes, links) {
  chart(target, {
    ...baseChartOption(),
    tooltip: { trigger: 'item' },
    series: [{ type: 'graph', layout: 'force', roam: true, draggable: true, force: { repulsion: 280, edgeLength: 88 }, label: { show: true, color: cssVar('--ink'), fontWeight: 850 }, edgeSymbol: ['none', 'arrow'], edgeSymbolSize: 8, lineStyle: { color: cssVar('--accent'), opacity: 0.36, curveness: 0.14 }, data: nodes, links }],
  });
}

function heatChart(target, rows) {
  const hours = Array.from({ length: 8 }, (_, i) => `${i * 3}:00`);
  const signals = rows.map((row) => row.key || row.id || row.semanticArea || row.severity).slice(0, 6);
  const data = [];
  signals.forEach((_, y) => hours.forEach((__, x) => data.push([x, y, Math.max(1, Math.round((Number(rows[y]?.count ?? rows[y]?.value ?? 1) * (x + 2)) % 18))])));
  chart(target, {
    ...baseChartOption(),
    tooltip: { position: 'top' },
    grid: { left: 68, right: 18, top: 20, bottom: 34 },
    xAxis: { type: 'category', data: hours, splitArea: { show: true }, axisLabel: { color: cssVar('--muted') } },
    yAxis: { type: 'category', data: signals, splitArea: { show: true }, axisLabel: { color: cssVar('--muted') } },
    visualMap: { min: 0, max: 18, calculable: false, orient: 'horizontal', left: 'center', bottom: 0, textStyle: { color: cssVar('--muted') }, inRange: { color: ['#e8f3ff', palette()[0], '#f81018'] } },
    series: [{ type: 'heatmap', data, label: { show: false } }],
  });
}

function renderMiniList(target, rows, mapper) {
  if (!target) return;
  target.innerHTML = rows.map((row) => {
    const mapped = mapper(row);
    return `<div class="mini-row"><strong>${escapeHtml(mapped.title)}</strong><span>${escapeHtml(mapped.mid)}</span><em>${escapeHtml(mapped.end)}</em></div>`;
  }).join('') || '<div class="chart-fallback">latest public snapshot unavailable</div>';
}

function renderRows(table, rows, columns, className) {
  if (!table) return;
  table.querySelectorAll(`.${className}`).forEach((row) => row.remove());
  table.insertAdjacentHTML('beforeend', rows.map((row) => `<div class="${className}">${columns.map((column) => `<span>${escapeHtml(column(row))}</span>`).join('')}</div>`).join(''));
}

function fillLiveValues(root, snapshot) {
  root.querySelectorAll('[data-live-value]').forEach((node) => { node.textContent = formatNumber(getPathValue(snapshot, node.dataset.liveValue)); });
  root.querySelectorAll('[data-live-percent]').forEach((node) => { node.textContent = formatPercent(getPathValue(snapshot, node.dataset.livePercent)); });
  root.querySelectorAll('[data-live-bytes]').forEach((node) => { node.textContent = formatBytes(getPathValue(snapshot, node.dataset.liveBytes)); });
  root.querySelectorAll('[data-live-text]').forEach((node) => { node.textContent = getPathValue(snapshot, node.dataset.liveText) || '--'; });
  document.querySelectorAll('[data-live-updated]').forEach((node) => { node.textContent = snapshot.stale ? 'stale public snapshot' : `Updated ${new Date(snapshot.generatedAt).toLocaleString()}`; });
}

function renderRegistry(snapshot) {
  lineChart(document.querySelector('[data-chart="releaseActivity"]'), snapshot.charts?.releaseActivity || [], ['pulls', 'pushes', 'scans'], ['pulls', 'pushes', 'scans'], { area: true });
  lineChart(document.querySelector('[data-chart="scanCoverageTrend"]'), snapshot.charts?.scanCoverageTrend || [], ['scanCoverage', 'signedCoverage', 'sbomCoverage'], ['scan', 'signed', 'SBOM'], { min: 0.65, max: 1, percent: true });
  pieChart(document.querySelector('[data-chart="severityDistribution"]'), (snapshot.charts?.severityDistribution || []).map((row) => ({ label: row.severity, value: row.count })));
  barChart(document.querySelector('[data-chart="storageByProject"]'), (snapshot.charts?.storageByProject || []).map((row) => ({ label: row.id, value: Math.round(Number(row.value || 0) * 100) })));
  radarChart(document.querySelector('[data-chart="supplyRadar"]'), [
    { name: 'scan', max: 1 }, { name: 'signed', max: 1 }, { name: 'SBOM', max: 1 }, { name: 'fresh', max: 1 }, { name: 'score', max: 1 },
  ], [snapshot.summary?.scanCoverage || 0, snapshot.summary?.signedCoverage || 0, snapshot.summary?.sbomCoverage || 0, snapshot.summary?.freshArtifactsRatio || 0, snapshot.quality?.supplyChainScore || 0], 'supply quality');
  sankeyChart(document.querySelector('[data-chart="imageFlow"]'), ['Build', 'Sign', 'Scan', 'SBOM', 'Policy', 'Promote', 'Deploy'].map((name) => ({ name })), [
    { source: 'Build', target: 'Sign', value: 8 }, { source: 'Sign', target: 'Scan', value: 8 }, { source: 'Scan', target: 'SBOM', value: 7 }, { source: 'SBOM', target: 'Policy', value: 7 }, { source: 'Policy', target: 'Promote', value: 6 }, { source: 'Promote', target: 'Deploy', value: 6 },
  ]);
  graphChart(document.querySelector('[data-chart="registryGraph"]'), (snapshot.anonymousRepositories || []).slice(0, 10).map((repo, index) => ({ name: repo.id, value: repo.artifactCount, symbolSize: 24 + Math.min(30, repo.artifactCount || 0), itemStyle: { color: palette()[index % palette().length] } })), (snapshot.anonymousRepositories || []).slice(1, 10).map((repo, index) => ({ source: (snapshot.anonymousRepositories || [])[0]?.id, target: repo.id, value: index + 1 })));
  renderMiniList(document.querySelector('[data-list="semanticGroups"]'), snapshot.semanticGroups || [], (row) => ({ title: row.label || row.key, mid: row.grade || row.health || `${formatNumber(row.repositories)} repos`, end: row.scanCoverage !== undefined ? formatPercent(row.scanCoverage) : formatPercent(row.storageUsedRatio) }));
  const projectTable = document.querySelector('[data-table="projects"]');
  const projects = Array.isArray(snapshot.anonymousItems) ? snapshot.anonymousItems : [];
  const message = projectTable?.querySelector('[data-live-message]');
  if (message) message.textContent = projects.length ? '' : 'latest public snapshot unavailable';
  renderRows(projectTable, projects, [(i) => i.id, (i) => i.semanticRole, (i) => formatNumber(i.artifacts), (i) => formatPercent(i.quotaUsedRatio), (i) => i.health], 'live-row five');
  renderRows(document.querySelector('[data-table="repositories"]'), snapshot.anonymousRepositories || [], [(i) => i.id, (i) => i.semanticRole, (i) => formatNumber(i.artifactCount), (i) => formatNumber(i.pullsLast24h), (i) => i.riskBand, (i) => formatPercent(i.sbomCoverage)], 'live-row six');
}

function renderCluster(snapshot) {
  lineChart(document.querySelector('[data-chart="resourceUsageTrend"]'), snapshot.charts?.resourceUsageTrend || [], ['cpuRequestCores', 'cpuUsageCores'], ['requested CPU', 'used CPU'], { area: true });
  lineChart(document.querySelector('[data-chart="workloadHealthTrend"]'), snapshot.charts?.workloadHealthTrend || [], ['readyWorkloads', 'workloads', 'warningEvents'], ['ready', 'total', 'warnings']);
  pieChart(document.querySelector('[data-chart="eventSeverityDistribution"]'), snapshot.charts?.eventSeverityDistribution || [], 'severity', 'count');
  sankeyChart(document.querySelector('[data-chart="clusterFlow"]'), ['Internet', 'Gateway', 'Cloud Functions', 'API Server', 'Scheduler', 'Controller', 'Worker Pools', 'Namespaces', 'Workloads'].map((name) => ({ name })), [
    { source: 'Internet', target: 'Gateway', value: 8 }, { source: 'Gateway', target: 'Cloud Functions', value: 5 }, { source: 'Gateway', target: 'API Server', value: 8 }, { source: 'API Server', target: 'Scheduler', value: 4 }, { source: 'API Server', target: 'Controller', value: 4 }, { source: 'Scheduler', target: 'Worker Pools', value: 6 }, { source: 'Controller', target: 'Namespaces', value: 6 }, { source: 'Namespaces', target: 'Workloads', value: Math.max(1, snapshot.summary?.workloads || 1) },
  ]);
  graphChart(document.querySelector('[data-chart="clusterGraph"]'), [
    { name: 'gateway', symbolSize: 48, itemStyle: { color: palette()[1] } }, { name: 'control-plane', symbolSize: 56, itemStyle: { color: palette()[0] } },
    ...(snapshot.anonymousNodes || []).slice(0, 5).map((node, index) => ({ name: node.id, symbolSize: 32 + Math.round((node.podUsageRatio || 0) * 24), itemStyle: { color: palette()[(index + 2) % palette().length] } })),
    ...(snapshot.anonymousWorkloads || []).slice(0, 8).map((workload, index) => ({ name: workload.id, symbolSize: 22 + Math.min(18, workload.readyReplicas || 0), itemStyle: { color: palette()[(index + 1) % palette().length] } })),
  ], [
    { source: 'gateway', target: 'control-plane' },
    ...(snapshot.anonymousNodes || []).slice(0, 5).map((node) => ({ source: 'control-plane', target: node.id })),
    ...(snapshot.anonymousWorkloads || []).slice(0, 8).map((workload, index) => ({ source: (snapshot.anonymousNodes || [])[index % Math.max(1, (snapshot.anonymousNodes || []).length)]?.id || 'control-plane', target: workload.id })),
  ]);
  renderMiniList(document.querySelector('[data-list="nodePools"]'), snapshot.semanticGroups?.nodePools || [], (row) => ({ title: row.key, mid: `${formatNumber(row.nodes)} nodes`, end: formatPercent(row.readiness) }));
  renderMiniList(document.querySelector('[data-list="workloadKinds"]'), snapshot.semanticGroups?.workloadKinds || [], (row) => ({ title: row.key, mid: `${formatNumber(row.workloads)} workloads`, end: formatPercent(row.readiness) }));
  const namespaceTable = document.querySelector('[data-table="namespaces"]');
  const namespaces = Array.isArray(snapshot.anonymousItems) ? snapshot.anonymousItems : [];
  const message = namespaceTable?.querySelector('[data-live-message]');
  if (message) message.textContent = namespaces.length ? '' : 'latest public snapshot unavailable';
  renderRows(namespaceTable, namespaces, [(i) => i.id, (i) => formatNumber(i.workloads), (i) => formatNumber(i.readyWorkloads), (i) => formatPercent(i.quotaUsedRatio), (i) => i.health], 'live-row five');
  renderRows(document.querySelector('[data-table="nodes"]'), snapshot.anonymousNodes || [], [(i) => i.id, (i) => i.role, (i) => i.zoneHint, (i) => i.ready ? 'ready' : 'not ready', (i) => formatNumber(i.cpuRequestCores), (i) => formatBytes(i.memoryRequestBytes), (i) => formatPercent(i.podUsageRatio)], 'live-row seven');
  renderRows(document.querySelector('[data-table="workloads"]'), snapshot.anonymousWorkloads || [], [(i) => i.id, (i) => i.kind, (i) => i.semanticRole, (i) => formatNumber(i.replicas), (i) => formatNumber(i.readyReplicas), (i) => formatNumber(i.restartCountLast24h), (i) => i.health], 'live-row seven');
}

function renderObservable(snapshot) {
  lineChart(document.querySelector('[data-chart="sloTrend"]'), snapshot.charts?.sloTrend || [], ['uptime', 'errorRate'], ['uptime', 'error rate'], { min: 0, max: 1, percent: true, area: true });
  lineChart(document.querySelector('[data-chart="alertTrend"]'), snapshot.charts?.alertTrend || [], ['normal', 'pending', 'firing'], ['normal', 'pending', 'firing'], { area: true });
  lineChart(document.querySelector('[data-chart="signalThroughput"]'), snapshot.charts?.signalThroughput || [], ['logs', 'metrics', 'traces'], ['logs', 'metrics', 'traces']);
  barChart(document.querySelector('[data-chart="dashboardUsage"]'), snapshot.charts?.dashboardUsage || [], 'id', 'viewsLast24h');
  heatChart(document.querySelector('[data-chart="signalHeat"]'), snapshot.semanticGroups?.signalPipelines || []);
  graphChart(document.querySelector('[data-chart="correlationGraph"]'), [
    { name: 'API gateway', symbolSize: 54, itemStyle: { color: palette()[0] } }, { name: 'incident', symbolSize: 42, itemStyle: { color: '#f81018' } },
    ...(snapshot.semanticGroups?.signalPipelines || []).map((row, index) => ({ name: row.key, symbolSize: 30 + Math.min(26, Math.log10((row.count || 1) + 1) * 10), itemStyle: { color: palette()[index % palette().length] } })),
    ...(snapshot.anonymousDashboards || []).slice(0, 5).map((row, index) => ({ name: row.id, symbolSize: 24 + Math.min(20, row.panels || 0), itemStyle: { color: palette()[(index + 1) % palette().length] } })),
  ], [
    ...(snapshot.semanticGroups?.signalPipelines || []).map((row) => ({ source: row.key, target: 'API gateway' })),
    { source: 'API gateway', target: 'incident' },
    ...(snapshot.anonymousDashboards || []).slice(0, 5).map((row) => ({ source: 'API gateway', target: row.id })),
  ]);
  renderMiniList(document.querySelector('[data-list="signalPipelines"]'), snapshot.semanticGroups?.signalPipelines || [], (row) => ({ title: row.key, mid: row.health, end: formatNumber(row.count) }));
  const eventsTable = document.querySelector('[data-table="events"]');
  const events = Array.isArray(snapshot.anonymousItems) ? snapshot.anonymousItems : [];
  const message = eventsTable?.querySelector('[data-live-message]');
  if (message) message.textContent = events.length ? '' : 'latest public snapshot unavailable';
  renderRows(eventsTable, events, [(i) => i.id, (i) => i.severity, (i) => i.semanticArea, (i) => formatNumber(i.count), (i) => i.status], 'live-row five');
  renderRows(document.querySelector('[data-table="dashboards"]'), snapshot.anonymousDashboards || [], [(i) => i.id, (i) => i.semanticArea, (i) => formatNumber(i.panels), (i) => formatNumber(i.queries), (i) => formatNumber(i.viewsLast24h), (i) => i.health], 'live-row six');
  renderRows(document.querySelector('[data-table="datasources"]'), snapshot.anonymousDatasources || [], [(i) => i.id, (i) => i.type, (i) => i.semanticArea, (i) => i.health, (i) => formatNumber(i.queryRatePerMinute), (i) => i.type], 'live-row six');
}

function renderSnapshot(root, snapshot) {
  lastSnapshot = snapshot;
  lastRoot = root;
  fillLiveValues(root, snapshot);
  if (product() === 'cluster') renderCluster(snapshot);
  else if (product() === 'observable') renderObservable(snapshot);
  else renderRegistry(snapshot);
  window.setTimeout(() => chartInstances.forEach((instance) => instance.resize()), 50);
}

async function loadLiveData(root) {
  try {
    const response = await fetch(root.dataset.endpoint, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    renderSnapshot(root, await response.json());
  } catch (error) {
    root.querySelectorAll('[data-live-value], [data-live-percent], [data-live-bytes], [data-live-text]').forEach((node) => { node.textContent = '--'; });
    document.querySelectorAll('[data-chart]').forEach((node) => { node.innerHTML = '<div class="chart-fallback">latest public snapshot unavailable</div>'; });
    const message = document.querySelector('[data-live-message]');
    if (message) message.textContent = 'latest public snapshot unavailable';
  }
}

window.addEventListener('resize', () => chartInstances.forEach((instance) => instance.resize()));
window.addEventListener('re8ch-theme-change', () => {
  chartInstances.forEach((instance) => instance.dispose());
  chartInstances.clear();
  if (lastRoot && lastSnapshot) renderSnapshot(lastRoot, lastSnapshot);
});

document.querySelectorAll('[data-live-root]').forEach((root) => {
  loadLiveData(root);
  window.setInterval(() => loadLiveData(root), refreshMs);
});
