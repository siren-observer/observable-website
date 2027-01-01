import assert from 'node:assert/strict';
globalThis.window = globalThis;
await import('../src/siren-verify.js');
const { buildModel, associate } = await import('../src/terminal/data.mjs');

const HOUR = 3600, end = 1_800_000_000 - (1_800_000_000 % HOUR);
const doc = (step, points, series, extra = {}) => ({
  window: { start: end - (points - 1) * step, end, stepSeconds: step }, mode: 'public', failed: [], ...extra,
  series: series.map(([metric, labels, f]) => ({ metric, labels,
    values: Array.from({ length: points }, (_, i) => [end - (points - 1 - i) * step, f(i)]).filter((p) => p[1] != null) })),
});
const noise = (i) => ((i * 7919) % 101) / 101;
const node = { kind: 'node', subject: 'h:00112233445566aa' };
const week = {
  signals: doc(HOUR, 169, [['api_rps', {}, (i) => (i < 84 ? 100 : 200) + noise(i)], ['cpu', {}, (i) => 10 + noise(i)]]),
  nodes: doc(HOUR, 169, [['node_ready', node, (i) => (i === 50 ? 0 : 1)], ['node_cpu', node, (i) => 0.5 + noise(i) / 10]]),
  workloads: doc(HOUR, 169, [
    ['restarts', { kind: 'pod', subject: '<img src=x onerror=1>' }, () => 3],
    ['restarts', { kind: 'pod', subject: 'h:ffffffffffffffff' }, (i) => (i < 4 ? 1 : null)],
  ], { failed: ['workload_cpu'] }),
  // On for hours 10-12 and 14-15 (one missed sample), then again from 160 on.
  alerts: doc(HOUR, 169, [
    ['alerts', { alertname: 'DiskFull', severity: 'critical' }, (i) => ((i >= 10 && i <= 15 && i !== 13) || i >= 160 ? 2 : null)],
    ['alerts', { alertname: 'DeadWatchdog', severity: 'info' }, () => 1],
  ], { own: true }),
};
const day = { signals: doc(300, 289, [['api_rps', {}, () => 200]]), nodes: doc(300, 289, []), workloads: doc(300, 289, []) };
const D = buildModel(week, day, null);

assert.equal(D.n, 169);
const byId = Object.fromEntries(D.objects.map((o) => [o.id, o]));
assert.equal(byId['node:00112233445566aa'].name, '#00112233');
assert.ok(Math.abs(byId['node:00112233445566aa'].series.node_cpu[0] - 50) < 1e-9, 'ratio becomes percent');
assert.ok(!byId['pod:ffffffffffffffff'], 'objects with too few points are dropped');
assert.ok(D.objects.every((o) => !/[<>"'= ]/.test(o.id + (o.kind === 'cluster' ? '' : o.name))), 'names carry no markup');
assert.deepEqual(D.failed, ['workload_cpu']);

const alerts = D.events.filter((e) => e.type === 'alert');
assert.deepEqual(alerts.map((e) => [(e.t - D.t0) / HOUR, e.end && (e.end - D.t0) / HOUR]), [[10, 16], [160, undefined]]);
assert.ok(alerts.every((e) => e.title === 'DiskFull'), 'the watchdog is not an event');
assert.equal(byId.cluster.series.alerts[13], 0);
assert.equal(byId.cluster.series.alerts[168], 2);
assert.deepEqual(D.events.filter((e) => e.type === 'node').map((e) => e.title), ['lost', 'ready']);
const shift = D.events.find((e) => e.type === 'shift' && e.title === 'api_rps');
assert.ok(shift && Math.abs((shift.t - D.t0) / HOUR - 84) <= 1, 'the level shift is found where it happened');
assert.ok(D.events.every((e, i) => e.id === i && (!i || D.events[i - 1].t <= e.t)));

// The same rule on our cluster is not in the paging list, so it is recorded and not counted.
const ours = buildModel({ ...week, alerts: { ...week.alerts, own: false } }, day, null);
assert.equal(ours.objects[0].series.alerts[168], 0);

associate(D);
assert.equal(D.fams[0].tested, 3);
assert.ok(D.fams[0].pass.every((r) => r.lv <= 2), 'the browser never claims more than L2');
console.log('terminal tests passed');
