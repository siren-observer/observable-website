// The claims on the "moments" screen, checked against the day it replays. Run: node scripts/test-moments.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readDay } from '../src/moments.mjs';

const file = JSON.parse(readFileSync(new URL('../src/data/day-minutes.json', import.meta.url), 'utf8'));
const day = readDay(file);
const hm = (i) => new Date(Date.parse(day.start) + i * 60000).toISOString().slice(11, 16);

assert.deepEqual(day.drops.map(hm), ['16:08', '22:08', '04:08', '10:13']);
assert.equal(day.alerts.length, day.drops.length, 'one alert for each drop and none without one');
day.alerts.forEach((a, i) => assert.ok(a > day.drops[i] && a - day.drops[i] <= 3, 'the alert follows its drop within three minutes'));
assert.ok(day.signals.every((s) => s.hits === day.drops.length), 'every signal on the screen follows every drop');
assert.ok(day.alone.length > 10 && day.alone.every((a) => a.ids.length < 3), 'bursts on their own never reach the quorum');
assert.deepEqual(day.signals.map((s) => s.within), [1, 2, 2, 4], 'minutes each signal took at most');

// a signal that stays flat must not be reported as following
const flat = structuredClone(file);
flat.signals.logs = flat.signals.logs.map((_, i) => 250 + (i % 3));
assert.equal(readDay(flat).signals.find((s) => s.id === 'logs').hits, 0);
// no machine names in what the page ships
assert.doesNotMatch(JSON.stringify(file), /wsl|r640|muaya|ubuntu|\d+\.\d+\.\d+\.\d+/i);
console.log('moments: ok', { alerts: day.alerts.map(hm), alone: day.alone.length, signals: day.signals.map((s) => `${s.id} ${s.hits}/${day.drops.length} within ${s.within} alone ${s.alone} chance ${(s.chance * 100).toFixed(1)}%`) });
