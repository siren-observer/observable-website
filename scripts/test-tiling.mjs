// The last screen: the tiling is a real Penrose tiling, and it counts what the view counts. Run: node scripts/test-tiling.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { penrose, patches, plan } from '../src/tiling.mjs';

const tiles = penrose(6), thick = tiles.filter((q) => q.thick).length;
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), side = len(tiles[0].p[0], tiles[0].p[1]);
for (const q of tiles) {
  for (let i = 0; i < 4; i += 1) assert.ok(Math.abs(len(q.p[i], q.p[(i + 1) % 4]) - side) < 1e-9, 'every side has the same length');
  const [a, b, , d] = q.p, turn = Math.acos(((b[0] - a[0]) * (d[0] - a[0]) + (b[1] - a[1]) * (d[1] - a[1])) / side ** 2) * 180 / Math.PI;
  assert.ok((q.thick ? [72, 108] : [36, 144]).some((x) => Math.abs(turn - x) < 1e-6), 'only the two Penrose rhombs');
}
assert.ok(Math.abs(thick / (tiles.length - thick) - (1 + Math.sqrt(5)) / 2) < .05, 'thick to thin is the golden ratio');
assert.equal(new Set(tiles.map((q) => q.c.map((v) => v.toFixed(6)).join())).size, tiles.length, 'no tile lies on another');

const text = readFileSync(new URL('../src/data/hours-scheduling.json', import.meta.url), 'utf8'), day = plan(JSON.parse(text));
assert.ok(day.steps.length > 60);
for (const s of day.steps) {
  const p = patches(tiles, s.machines), all = [...p.of.values()].flat();
  assert.equal(p.per, 1); assert.equal(all.length, s.machines.reduce((n, m) => n + m.pods, 0), 'one tile for every running pod');
  assert.equal(new Set(all).size, all.length, 'no tile belongs to two machines');
}
for (const s of JSON.parse(text).series) for (const [k, v] of Object.entries(s.labels)) assert.ok(k === 'subject' ? /^h:[0-9a-f]{16}$/.test(v) : k === 'kind' ? ['node', 'cluster'].includes(v) : k === 'state' && /^[A-Za-z]+$/.test(v), `${k}=${v} is public`);

const v = (metric, labels, ...values) => ({ metric, labels, values: values.map((x, i) => [i * 60, x]).filter((p) => p[1] !== null) }), node = (subject) => ({ kind: 'node', subject });
const steps = plan({ window: { start: 0, end: 60, stepSeconds: 60 }, series: [
  v('machine_pods', node('h:a'), 5, 6), v('node_ready', node('h:a'), 1, 1), v('machine_placed', node('h:a'), null, 1),
  v('machine_pods', node('h:b'), 3, 3), v('node_ready', node('h:b'), 1, 1), v('machine_shut', node('h:b'), null, 1),
  v('machine_pods', node('h:c'), 2, 2), v('node_ready', node('h:c'), 1, 0), v('machine_shut', node('h:c'), 1, 1),
  v('machine_pods', node('h:d'), 2, 2), v('node_ready', node('h:d'), 1, 1), v('machine_cordoned', node('h:d'), 1, 1),
  v('pods_waiting', { kind: 'cluster', state: 'unschedulable' }, 4, 3), v('pods_waiting', { kind: 'cluster', state: 'backoff' }, 1, 0),
  v('attempts', { kind: 'cluster', state: 'unschedulable' }, 30, 12), v('refused_by', { kind: 'cluster', state: 'NodePorts' }, 1, 1), v('refused_by', { kind: 'cluster', state: 'NodeAffinity' }, 0, 4),
] }).steps;
assert.deepEqual(steps[0].machines.map((m) => m.state), ['open', 'open', 'shut', 'out']);
assert.deepEqual(steps[1].machines.map((m) => m.state), ['open', 'shut', 'out', 'out'], 'a machine that is gone is not one Penrose shut');
assert.equal(steps[1].machines[0].placed, 1);
assert.deepEqual(steps.map((s) => s.waiting), [5, 3]); assert.deepEqual(steps.map((s) => s.tries), [30, 12]);
assert.deepEqual(steps[1].refused, ['NodeAffinity', 'NodePorts']);
assert.equal(patches(tiles, [{ id: 'h:big', pods: 5000 }]).per, 5, 'a large cluster shares tiles');
assert.deepEqual([...patches(tiles, []).of], []);
console.log(`tiling: ok, ${tiles.length} tiles`);
