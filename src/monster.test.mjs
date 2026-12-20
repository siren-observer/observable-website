import test from 'node:test';
import assert from 'node:assert/strict';
import {signal} from './monster.mjs';
const now=1800000000000;
test('blank and invalid points never appear as zero',()=>{
  assert.equal(signal({values:[[now,null],[now,'NaN'],[now+1,3],[now,'']]},now),null);
  assert.equal(signal({values:[[now,'0']]},now).value,0);
});
test('seconds and milliseconds, sorted, last duplicate wins',()=>{
  const r=signal({values:[[now,3],[now/1000-60,2],[now/1000,4]]},now);
  assert.deepEqual(r.points,[[now-60000,2],[now,4]]);
  assert.equal(r.z,null);
});
test('robust departure excludes the latest point from baseline',()=>{
  const values=Array.from({length:10},(_,i)=>[now-(9-i)*300000,i===9?100:i]);
  const r=signal({values},now);
  assert.ok(r.z>3);
  assert.equal(r.ageLimit,900000);
  assert.equal(signal({values:values.map(([t])=>[t,0])},now).z,null);
});
