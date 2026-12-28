// The first screen: which alerts are up, and since when. Run: node scripts/test-lanes.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lanes, runAt, since } from '../src/lanes.mjs';

const text = readFileSync(new URL('../src/data/hours-alerts.json', import.meta.url), 'utf8');
const day = lanes([JSON.parse(text)]);
assert.equal(day.lanes.length, 17, 'every rule of the recording but the watchdog');
assert.ok(day.lanes.every((l) => l.v.length === day.times.length));
const rank = day.lanes.map((l) => ['info', 'warning', 'critical'].indexOf(l.severity));
assert.deepEqual(rank, [...rank].sort((a, b) => b - a), 'the loud ones are on top');
for (const s of JSON.parse(text).series) for (const [k, v] of Object.entries(s.labels)) assert.ok(k === 'alertname' ? /^[A-Za-z0-9]+$/.test(v) : k === 'severity' ? ['critical', 'warning', 'info'].includes(v) : k === 'kind' || (k === 'state' && v === 'firing'), `${k}=${v} is public`);

const doc = (start, end, stepSeconds, rules) => ({ window: { start, end, stepSeconds }, series: rules.map(([alertname, severity, on]) => ({ labels: { kind: 'alert', alertname, severity }, values: on.map((t) => [t, 1]) })) });
const six = doc(0, 21600, 300, [['Slow', 'warning', [300, 600, 18600, 18900]], ['Down', 'critical', [18000, 18300]], ['RestWatchdog', 'warning', [0, 300]]]);
const one = doc(18000, 21600, 60, [['Slow', 'warning', [18600, 18660, 21540, 21600]], ['Fresh', 'info', [21600]]]);
const both = lanes([six, one]), of = Object.fromEntries(both.lanes.map((l) => [l.name, l]));
assert.deepEqual(both.times.slice(58, 63), [17400, 17700, 18000, 18060, 18120], 'the last hour is read minute by minute');
assert.deepEqual(Object.keys(of), ['Fresh', 'Slow'], 'an alert that only the coarse answer saw inside the last hour is gone');
assert.deepEqual(of.Slow.runs, [{ from: 300, to: 900 }, { from: 18600, to: 18720 }, { from: 21540, to: null }]);
assert.equal(runAt(of.Slow, 700).from, 300); assert.equal(runAt(of.Slow, 5000), null);
assert.equal(since(of.Slow, 21600), 21540, 'a long rest starts a new alert');
assert.equal(since(of.Slow, 20000), null);
const flap = lanes([doc(0, 6000, 300, [['Flap', 'warning', [300, 600, 1800, 3000]]])]).lanes[0];
assert.equal(since(flap, 3000), 300, 'short breaks belong to the same alert');
assert.deepEqual(lanes([doc(0, 600, 300, [])]).lanes, []);
console.log('lanes: ok');

const impact = lanes([doc(0, 600, 300, [
  ['Re8chNodeInventoryNotReady', 'high', [0,300]],
  ['SirenNodeAnomalySevere', 'critical', [300]],
  ['SirenCoreNodeNotReady', 'warning', [300]],
  ['SirenNodeTookServicesDown', 'warning', [300]],
  ['SirenServiceDown', 'critical', [300]],
  ['SirenP0ServiceDown', 'critical', [300]],
  ['SirenErrorBudgetBurnFast', 'warning', [300]],
])]);
assert.deepEqual(impact.lanes.map(l => l.severity), ['critical','warning','info','info','info','info','info']);
assert.equal(impact.lanes.filter(l => runAt(l, 600)).length, 0);
