import { displaySeverity } from '../lanes.mjs';
// The terminal's only data source: the Siren views on this origin.
// Turns the 7-day and 24-hour views into one model of objects, series and events.
import { fetchView, facts, total } from '../siren-data.mjs';

const CLUSTER = ['api_rps', 'api_p99', 'cpu', 'mem', 'net_rx', 'net_tx', 'disk_w', 'logs', 'restarts', 'netpol'];
// view metric -> [object kind, metric on that object, scale]
const ENTITY = {
  namespace_cpu: ['namespace', 'cpu', 1], workload_cpu: ['workload', 'cpu', 1], restarts: ['pod', 'pod_restarts', 1],
  node_cpu: ['node', 'node_cpu', 100], node_ready: ['node', 'ready', 1], pressure: ['exporter', 'pressure', 1],
};
// Names reach innerHTML and data attributes, so only name characters pass.
const clean = (s) => String(s ?? '').replace(/[^\w.:\-/]/g, '');
const label = (s) => (s.startsWith('h:') ? '#' + s.slice(2, 10) : s);
// Our cluster ranks alerts by rule name. Somebody else's rules are ranked by the severity they carry.
const ownSeverity = (s) => ({ critical: 'critical', high: 'high', page: 'critical', error: 'high', info: 'info', none: 'info' })[s.toLowerCase()] || 'warning';
const quiet = (l) => !l.alertname || l.alertname.endsWith('Watchdog');

export function buildModel(week, day, triage) {
  const { start: t0, end, stepSeconds: step } = week.signals.window;
  const n = Math.round((end - t0) / step) + 1;
  const { start: f0, end: f1, stepSeconds: fstep } = day.signals.window;
  const fn = Math.round((f1 - f0) / fstep) + 1;
  const objects = new Map([['cluster', { id: 'cluster', kind: 'cluster', name: '全集群', series: {}, fine: {} }]]);
  const place = (values, from, by, size, k) => {
    const a = Array(size).fill(null);
    for (const [t, v] of values) {
      const i = Math.round((t - from) / by);
      if (i >= 0 && i < size && Number.isFinite(v)) a[i] = v * k;
    }
    return a;
  };
  const add = (docs, field, from, by, size) => {
    for (const s of docs.signals.series) {
      if (CLUSTER.includes(s.metric)) objects.get('cluster')[field][s.metric] = place(s.values, from, by, size, 1);
    }
    for (const s of [...docs.nodes.series, ...docs.workloads.series]) {
      const [kind, metric, k] = ENTITY[s.metric] || [];
      const subject = clean(s.labels.subject);
      if (kind !== s.labels.kind || !subject) continue;
      const id = kind + ':' + subject.replace(/^h:/, '');
      if (field === 'fine' && !objects.has(id)) continue;
      if (!objects.has(id)) {
        const owner = kind === 'workload' && !subject.startsWith('h:') ? 'namespace:' + subject.split('/')[0] : undefined;
        objects.set(id, { id, kind, name: label(subject), parent: owner, series: {}, fine: {} });
      }
      objects.get(id)[field][metric] = place(s.values, from, by, size, k);
    }
  };
  add(week, 'series', t0, step, n);
  // The top-30 lists let a series in for an hour and drop it again; keep only
  // objects with enough points to describe.
  for (const [id, o] of objects) {
    const most = Math.max(0, ...Object.values(o.series).map((a) => a.filter((v) => v != null).length));
    if (id !== 'cluster' && most < 12) objects.delete(id);
  }
  add(day, 'fine', f0, fstep, fn);
  for (const o of objects.values()) if (o.parent && !objects.has(o.parent)) delete o.parent;

  const events = [];
  const rules = {};
  const sum = Array(n).fill(0);
  for (const s of week.alerts.series) {
    if (quiet(s.labels)) continue;
    const name = clean(s.labels.alertname);
    const sev = week.alerts.own ? ownSeverity(clean(s.labels.severity)) : displaySeverity({ alertname: name, severity: clean(s.labels.severity) });
    const a = place(s.values, t0, step, n, 1);
    rules[name] = { sev };
    if (sev !== 'info') a.forEach((v, i) => { sum[i] += v || 0; });
    let open = null;
    for (let i = 0; i <= n; i++) {
      const on = i < n && a[i] > 0;
      if (on) {
        if (open) { open.last = i; open.peak = Math.max(open.peak, a[i]); } else open = { i, last: i, peak: a[i] };
      } else if (open && (i - open.last > 1 || i >= n)) {
        // One missed hourly sample does not end an alert.
        events.push({ type: 'alert', t: t0 + open.i * step, end: open.last >= n - 1 ? undefined : t0 + (open.last + 1) * step,
          open0: open.i === 0, title: name, sev, n: open.peak, obj: 'cluster' });
        open = null;
      }
    }
  }
  objects.get('cluster').series.alerts = sum;
  for (const o of objects.values()) {
    const a = o.series.ready;
    if (!a) continue;
    let was = null;
    a.forEach((v, i) => {
      if (v == null) return;
      if (was != null && v !== was) events.push({ type: 'node', t: t0 + i * step, title: v ? 'ready' : 'lost', sev: v ? '' : 'warning', obj: o.id });
      was = v;
    });
  }
  const list = [...objects.values()];
  const filled = (a) => a.filter((v) => v != null).length;
  const x = (a) => { let last = a.find((v) => v != null); return a.map((v) => (last = v ?? last)); };
  // Level shifts, tested together so that one false-discovery rate covers all of them.
  const tested = list.filter((o) => ['cluster', 'node', 'namespace'].includes(o.kind)).flatMap((o) => Object.entries(o.series)
    .filter(([m, a]) => m !== 'ready' && filled(a) >= n * 0.95 && new Set(a).size > 8)
    .map(([m, a]) => ({ name: [o.id, m], t: a.map((_, i) => t0 + i * step), x: x(a) })));
  for (const r of window.sirenVerify.changeBatch(tested, { B: 99 })) {
    if (r.level < 2 || !r.before || Math.abs(r.change / r.before) < 0.15) continue;
    events.push({ type: 'shift', t: r.at, title: r.name[1], obj: r.name[0], before: r.before, after: r.after, q: r.q, sev: '' });
  }
  events.sort((a, b) => a.t - b.t).forEach((e, i) => { e.id = i; });

  const f = triage ? facts(triage) : null;
  const now = f && {
    down: total(f.targets_total) - total(f.targets_up), targets: total(f.targets_total),
    restarts: total(f.restarts_total_24h), looping: total(f.looping_workloads),
  };
  return { t0, step, n, f0, fstep, fn, objects: list, events, rules, now, cpTested: tested.length, fams: null,
    mode: week.signals.mode, at: week.signals.generatedAt, failed: Object.values(week).flatMap((d) => d.failed || []) };
}

// Pairwise association among the cluster signals, graded in the browser up to L2.
export function associate(D) {
  const c = D.objects[0].series;
  const ids = Object.keys(c).filter((m) => c[m].filter((v) => v != null).length >= D.n * 0.95);
  const fill = (a) => { let last = a.find((v) => v != null); return a.map((v) => (last = v ?? last)); };
  const rows = window.sirenVerify.verifyBatch(ids.map((m) => fill(c[m])), ids, { period: 86400 / D.step, B: 99 });
  const why = {};
  for (const r of rows) if (r.level < 1) why[r.blocked_by] = (why[r.blocked_by] || 0) + 1;
  D.fams = [{ id: 'signals', name: '全集群信号', series: ids.length, tested: rows.length, why,
    pass: rows.filter((r) => r.level >= 1).map((r) => ({ a: ['cluster', r.a], b: ['cluster', r.b], lv: r.level, r: r.r, lag: r.lag,
      q: r.q, ne: r.n_eff, rc: r.r_controlled, h1: r.half1, h2: r.half2, by: r.blocked_by })) }];
}

const each = async (range, names) => Object.fromEntries(await Promise.all(names.map(async (v) => [v, await fetchView(v, range)])));
export async function load() {
  const [week, day, triage] = await Promise.all([
    each('7d', ['signals', 'nodes', 'workloads', 'alerts']),
    each('24h', ['signals', 'nodes', 'workloads']),
    fetchView('triage', '24h').catch(() => null),
  ]);
  return buildModel(week, day, triage);
}

if (typeof document !== 'undefined') {
  window.SOURCE = {
    load, associate,
  };
}
