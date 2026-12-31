import assert from 'node:assert/strict';
import test from 'node:test';
import { planStaticDelta, publishStaticDelta } from '../scripts/static-delta.mjs';

const files = ['index.html', 'about', 'assets/app.js'].map((key, i) => ({
  key, hash: 'h' + i, contentType: i === 2 ? 'application/javascript' : 'text/html; charset=utf-8',
}));
const remote = files.map(({key, hash}) => ({ Key: key, ETag: '"' + hash + '"' }));

test('unchanged site needs no writes, unknown hashes are retried', () => {
  assert.deepEqual(planStaticDelta(files, remote).phases.flat(), []);
  assert.equal(planStaticDelta(files, remote, true).phases.flat().length, 3);
  assert.deepEqual(planStaticDelta(files, [remote[0], remote[1], { Key: files[2].key }]).phases.flat(), [files[2]]);
});

test('assets, aliases, entry, cleanup in order while retaining old chunks', async () => {
  const calls = [];
  const plan = planStaticDelta(files, [{Key: 'assets/old.js'}, {Key: 'gone'}]);
  await publishStaticDelta(plan, f => calls.push(f.key), keys => calls.push(keys));
  assert.deepEqual(calls, ['assets/app.js', 'about', 'index.html', ['gone']]);
});

test('asset failure blocks entry and cleanup', async () => {
  const plan = planStaticDelta(files, [{Key: 'gone'}]);
  const calls = [];
  await assert.rejects(publishStaticDelta(plan, async f => {
    calls.push(f.key);
    throw new Error('failed');
  }, () => calls.push('remove')), /failed/);
  assert.deepEqual(calls, ['assets/app.js']);
  assert.throws(() => planStaticDelta([], remote), /Missing/);
  assert.throws(() => planStaticDelta([...files, files[0]], remote), /Duplicate/);
});
