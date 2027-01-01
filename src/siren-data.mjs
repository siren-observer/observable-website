// One data path for every Siren page: /api/siren/views/<view> on this origin,
// proxied by the worker to ops-lens. Signed in, the response carries real
// names; anonymous, every entity is an HMAC handle (h:<16 hex>) that stays the
// same across views for the month (re8ch/service-backend public-evidence-privacy,
// liveAnonymized). Pages never see PromQL and never talk to Grafana for data.
export const VIEWS = ['signals', 'triage', 'nodes', 'workloads', 'alerts', 'strands', 'scheduling'];
export const RANGES = ['1h', '6h', '24h', '7d'];

export const METRICS = {
  api_rps: ['控制面请求', 'Control-plane requests', 'req/s'],
  api_p99: ['控制面 p99 延迟', 'Control-plane p99', 'ms'],
  cpu: ['容器 CPU', 'Container CPU', 'cores'],
  disk_w: ['磁盘写入', 'Disk writes', 'MB/s'],
  logs: ['日志写入量', 'Log ingest', 'lines/s'],
  restarts: ['容器重启', 'Restarts', '/20 min'],
  mem: ['工作集内存', 'Working-set memory', 'GiB'],
  net_rx: ['网络流入', 'Network in', 'MB/s'],
  net_tx: ['网络流出', 'Network out', 'MB/s'],
  netpol: ['网络策略事件', 'Network policy events', '/s'],
  node_cpu: ['节点 CPU', 'Node CPU', ''],
  node_ready: ['节点就绪', 'Node ready', ''],
  node_ready_7d: ['7 天就绪率', '7-day ready share', ''],
  pressure: ['Siren 压力', 'Siren pressure', ''],
  namespace_cpu: ['命名空间 CPU', 'Namespace CPU', 'cores'],
  workload_cpu: ['工作负载 CPU', 'Workload CPU', 'cores'],
  alerts_firing: ['在响告警', 'Firing alerts', ''],
  targets_total: ['采集目标', 'Scrape targets', ''],
  targets_up: ['在线目标', 'Targets up', ''],
  restarts_24h: ['24 小时重启', 'Restarts in 24 h', ''],
  restarts_total_24h: ['24 小时重启合计', 'Restarts in 24 h, total', ''],
  looping_workloads: ['重启超过 20 次的工作负载', 'Workloads restarting over 20 times', ''],
};
const KINDS = {
  node: ['节点', 'node'], namespace: ['命名空间', 'namespace'], workload: ['工作负载', 'workload'],
  pod: ['Pod', 'pod'], job: ['采集任务', 'job'], exporter: ['采集端点', 'exporter'],
  alert: ['告警', 'alert'], cluster: ['全集群', 'cluster'],
};
const zh = (lang) => /^zh/i.test(lang || (typeof document !== 'undefined' ? document.documentElement.lang : 'en'));

export function metricName(id, lang) {
  const m = METRICS[id];
  return m ? m[zh(lang) ? 0 : 1] : id;
}
export function metricUnit(id) {
  return METRICS[id]?.[2] || '';
}

// "节点 #3fa9c2d1" for a handle, the real name when signed in.
export function subjectLabel(labels = {}, lang) {
  const kind = KINDS[labels.kind]?.[zh(lang) ? 0 : 1] || labels.kind || '';
  const s = labels.subject;
  if (!s) return labels.alertname ? labels.alertname + (labels.severity ? ' · ' + labels.severity : '') : kind;
  return s.startsWith('h:') ? kind + ' #' + s.slice(2, 10) : s;
}

// A visitor's own data endpoint, set by /connect/ after sign-in. It lives in memory only.
let own = null;
export function setSource(source) { own = source; }

export async function fetchView(view, range = '6h', { signal } = {}) {
  if (!VIEWS.includes(view) || !RANGES.includes(range)) throw new Error('unknown view');
  const res = own
    ? await fetch(`${own.origin}/v1/views/${view}?range=${range}`, { cache: 'no-store', credentials: 'omit', redirect: 'error', signal,
      headers: { Accept: 'application/json', Authorization: 'Bearer ' + own.token, 'Siren-Binding': own.binding } })
    : await fetch(`/api/siren/views/${view}?range=${range}`, { cache: 'no-store', credentials: 'same-origin', signal });
  if (own && !res.ok) own.refused?.(res.status, await res.json().catch(() => ({})));
  if (!res.ok) throw new Error('view ' + view + ' ' + res.status);
  const doc = await res.json();
  doc.mode = res.headers.get('X-Siren-Mode') || (doc.evidenceClass === 'live-anonymized' ? 'public' : 'private');
  doc.own = !!own;
  return doc;
}

// Range series in the shape the charts, heat map, correlation and monster use.
export function toSamples(doc, lang) {
  return (doc.series || []).filter((s) => Array.isArray(s.values) && s.values.length).map((s, index) => {
    const who = subjectLabel(s.labels, lang);
    const title = metricName(s.metric, lang);
    return {
      id: JSON.stringify([s.metric, s.labels.subject || s.labels.alertname || '']),
      panel: s.metric, metric: s.metric, index, labels: who, subject: s.labels.subject || null,
      title: s.labels.kind === 'cluster' ? title : title + ' · ' + who,
      label: s.labels.kind === 'cluster' ? title : title + ' · ' + who,
      unit: metricUnit(s.metric), values: s.values,
    };
  });
}

// Instant values by metric id: {metric: [{labels, value, label}]}
export function facts(doc, lang) {
  const out = {};
  for (const s of doc.series || []) {
    if (typeof s.value !== 'number') continue;
    (out[s.metric] ||= []).push({ labels: s.labels, value: s.value, label: subjectLabel(s.labels, lang) });
  }
  return out;
}
export const total = (rows) => (rows || []).reduce((a, r) => a + r.value, 0);

// One line every page shows, so a reader always knows which mode they are in.
export function modeLine(doc, lang) {
  const at = doc.generatedAt ? new Date(doc.generatedAt).toISOString().slice(11, 16) + ' UTC' : '';
  if (doc.mode === 'private') return (zh(lang) ? '已登录 · 实时 · 真实名称 · ' : 'Signed in · Live · Real names · ') + at;
  return (zh(lang) ? '匿名 · 实时 · 名称已按月轮换哈希 · ' : 'Anonymous · Live · Names hashed, rotated monthly · ') + at;
}
