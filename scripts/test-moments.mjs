// What the moments screen may claim, checked on the recorded day and on made-up readings. Run: node scripts/test-moments.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lay, read, jumping, CROWD, LEVEL } from '../src/moments.mjs';

const text = readFileSync(new URL('../src/data/day-strands.json', import.meta.url), 'utf8'), file = JSON.parse(text);
const hm = (state, i) => new Date((state.start + i * 60) * 1000).toISOString().slice(11, 16);

const day = lay(null, file), seen = read(day);
assert.equal(day.lines.length, 44);
const real = seen.events.filter((e) => e.machines);
assert.deepEqual(real.map((e) => hm(day, e.at)), ['16:08', '22:08', '04:08', '10:13']);
assert.ok(real.every((e) => e.awake !== null && e.awake <= 4), 'every drop of the recorded day wakes it within four minutes');
assert.ok(real.every((e) => e.cross.every((x) => x !== null)), 'each of the four signals follows each drop');
assert.deepEqual(seen.events.filter((e) => !e.machines).map((e) => hm(day, e.at)), [], 'nothing else in the day wakes it');
for (const s of JSON.parse(text).series) for (const [k, v] of Object.entries(s.labels)) assert.ok(k === 'kind' ? ['cluster', 'strand'].includes(v) : k === 'subject' && /^r\d\d$/.test(v), `${k}=${v} is public`);

// made-up readings: `kinds` signals with `per` lines each, jumping at the given minutes
const flat = (n, at) => Array.from({ length: n }, (_, i) => (at !== undefined && i >= at && i < at + 2 ? LEVEL + 20 : i % 5));
const make = (jumps, { drops = [], n = 120, start = 6e8 } = {}) => ({
  window: { start, end: start + (n - 1) * 60, stepSeconds: 60 }, drops,
  series: [...['cpu', 'netpol', 'restarts', 'logs'].map((metric) => ({ metric, labels: { kind: 'cluster' }, shape: flat(n) })),
    ...jumps.map(([metric, at], i) => ({ metric, labels: { kind: 'strand', subject: `h:${i}` }, shape: flat(n, at) }))],
});
const wakes = (doc) => read(lay(null, doc)).events.filter((e) => e.awake !== null).length;
const three = [...Array(CROWD)].map((_, i) => [['cpu', 'restarts', 'logs'][i % 3], 60 + (i % 3)]);
assert.equal(wakes(make(three)), 1, 'enough lines of enough kinds wake it without a machine');
assert.equal(wakes(make(three.slice(1))), 0, 'one line fewer does not');
assert.equal(wakes(make(three.map(([, at]) => ['cpu', at]))), 0, 'one signal alone does not, however many lines');
assert.equal(wakes(make(three.map(([m], i) => [m, 40 + i * 5]))), 0, 'the same lines spread over half an hour do not');
const lone = make([['cpu', 60]], { drops: [{ at: 6e8 + 59 * 60, end: 6e8 + 60 * 60, machines: 1 }] });
assert.equal(read(lay(null, lone)).events[0].awake, null, 'a drop that moves one line is shown and does not wake it');

// rates fill up again after monitoring was down: that is not a burst
const gap = make(three); for (const s of gap.series) for (let i = 50; i < 60; i += 1) s.shape[i] = null;
assert.equal(wakes(gap), 0);

// the last hour laid over the day keeps every line in place and adds the new minutes
const later = make(three, { n: 60, start: 6e8 + 65 * 60 }), both = lay(lay(null, make(three)), later);
assert.equal(both.start, 6e8); assert.equal(both.lines[4].q.length, 125); assert.equal(both.lines.length, 4 + CROWD);
assert.equal(lay(lay(null, make(three)), make(three, { start: 6e8 + 9e4 })).start, 6e8 + 9e4, 'after a long absence it starts afresh');
assert.ok(jumping(day.lines, real[0].at + 3) >= CROWD);
console.log('moments: ok', real.map((e) => `${hm(day, e.at)} +${e.awake.toFixed(1)} min, ${e.hits.size} lines`));
