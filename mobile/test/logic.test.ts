import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { age, alertName, going, mood, readCluster } from '../src/lib/cluster.ts';
import { cleanUrl, strips } from '../src/lib/server.ts';
import { decide, openIncidents } from '../src/lib/watch.ts';
import { WORDS } from '../src/lib/words.ts';

const doc = (on: Record<string, string>, end = 6000) => ({ window: { start: end - 1200, end, stepSeconds: 300 }, series: Object.entries(on).map(([alertname, severity]) => ({ labels: { alertname, severity }, values: [[end - 300, 1], [end, 1]] })) });

test('one machine dropping out is a degradation, not an incident', () => {
  const m = mood(readCluster(doc({ Re8chNodeInventoryNotReady: 'critical', SirenCoreNodeNotReady: 'warning', SirenServicesIdle: 'info' })));
  assert.equal(m.mood, 'fine'); assert.equal(m.hurt.length, 0); assert.equal(m.degraded.length, 3);
});
test('a P0 beats a P1, and both hurt the whole', () => {
  assert.equal(mood(readCluster(doc({ SirenP0ServiceDown: 'critical', SirenP1ServiceDown: 'warning' }))).mood, 'down');
  assert.equal(mood(readCluster(doc({ SirenP1ServiceDown: 'warning' }))).mood, 'hurt');
});
test('a failed query is not an empty list', () => {
  assert.throws(() => readCluster({ ...doc({}), failed: ['alerts_firing'] })); assert.throws(() => readCluster({}));
});
test('old data stops being live', () => {
  const c = readCluster(doc({}));
  assert.equal(age(c, 6100).freshness, 'live'); assert.equal(age(c, 6000 + 901).freshness, 'old'); assert.equal(age({ ...c, freshness: 'recording' }, 9e9).freshness, 'recording');
});
test('the bundled recording can be read and the watchdog is left out', () => {
  const c = readCluster(JSON.parse(readFileSync(new URL('../../src/data/hours-alerts.json', import.meta.url), 'utf8')));
  assert.ok(c.lanes.length > 5 && going(c).length > 0 && !c.lanes.some((l) => /Watchdog/.test(l.name)));
});
test('names', () => {
  assert.equal(alertName('SirenP0ServiceDown', 'zh'), '关键服务停了'); assert.equal(alertName('Re8chPVCPending', 'en'), 'PVC Pending'); assert.equal(alertName('SirenServiceDown', 'zh'), '服务没有一个副本在跑');
});
test('server address: https only, plain http for a developer on this machine', () => {
  assert.equal(cleanUrl(' siren.example.com/ '), 'https://siren.example.com'); assert.equal(cleanUrl('https://a.example/siren//'), 'https://a.example/siren'); assert.equal(cleanUrl('http://127.0.0.1:8787', true), 'http://127.0.0.1:8787');
  for (const bad of ['', 'http://a.example', 'http://127.0.0.1:8787', 'https://u:p@a.example', 'ftp://a.example', 'https://a.example?x=1', 'javascript:alert(1)']) assert.throws(() => cleanUrl(bad), bad);
  assert.throws(() => cleanUrl('http://a.example', true));
});
test('notices: the first look is silent, then only changes', () => {
  assert.deepEqual(decide(undefined, { a: 'A' }), []); assert.deepEqual(decide({ a: 'A' }, { a: 'A' }), []);
  assert.deepEqual(decide({ a: 'A' }, { b: 'B' }), [{ kind: 'begin', key: 'b', title: 'B' }, { kind: 'over', key: 'a', title: 'A' }]);
});
test('an incident that is being proven or cannot be seen is not over', () => {
  const list = (answer: any) => [{ id: 'x', title: 'X', answer }];
  assert.deepEqual(openIncidents(list('no')), { x: 'X' });
  for (const a of ['proving', 'unseen', 'soon']) { assert.deepEqual(openIncidents(list(a), { x: 'X' }), { x: 'X' }); assert.deepEqual(openIncidents(list(a)), {}); }
  for (const a of ['yes', 'nothing']) assert.deepEqual(openIncidents(list(a), { x: 'X' }), {});
});
test('a missing check stays empty in the strip', () => {
  assert.deepEqual(strips([{ t: 0, place: 'a', ok: true }, { t: 10, place: 'a', ok: false }, { t: 11, place: 'a', ok: true }, { t: 99, place: 'a', ok: true }], 0, 40, 4), [{ place: 'a', cells: [1, 2, 0, 0] }]);
});
test('both languages have the same words', () => {
  const shape = (x: any): any => (typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shape(v)])) : typeof x);
  assert.deepEqual(shape(WORDS.zh), shape(WORDS.en));
});
