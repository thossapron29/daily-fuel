import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moduleUrl } from './ts-module.mjs';

const { weightHistory, latestWeight, localWeightResult, withProfileWeight } = await import(await moduleUrl('../lib/weight-log.ts'));

test('weight chart averages same-day records, excludes the partner and keeps gaps and raw history', () => {
  const rows = [
    {id:'a', profile_id:'new', date:'2026-12-28', weight:60.1},
    {id:'b', profile_id:'new', date:'2026-12-28', weight:60.3},
    {id:'c', profile_id:'ben', date:'2026-12-29', weight:80},
    {id:'d', profile_id:'new', date:'2027-01-01', weight:60},
    {id:'e', profile_id:'new', date:'2027-01-04', weight:61},
  ];
  const {records, week} = weightHistory(rows, 'new', '2027-01-01');
  assert.deepEqual(records.map(row => row.id), ['e','d','a','b']);
  assert.deepEqual(rows.map(row => row.id), ['a','b','c','d','e']);
  assert.equal(week.length, 7);
  assert.equal(week[0].count, 2);
  assert.ok(Math.abs(week[0].average - 60.2) < 0.00001);
  assert.deepEqual(week.slice(1).map(item => item.average), [null,null,null,60,null,null]);
  assert.equal(week[6].date, '2027-01-03');
});

test('no weight or measurements outside the week leave all chart days empty', () => {
  const {records, week} = weightHistory([{id:'a', profile_id:'new', date:'2026-12-28', weight:61}], 'new', '2026-12-14');
  assert.equal(records.length, 1);
  assert.ok(week.every(item => !item.count && item.average === null));
  assert.deepEqual(weightHistory([], 'ben', '2026-12-14').records, []);
});

test('the most recent individual weight wins even after reload in a different row order', () => {
  const weights = [
    {id:'d',profile_id:'new',date:'2026-12-23',weight:62,recorded_at:'2026-12-23T15:00:00+07:00'},
    {id:'a',profile_id:'new',date:'2026-12-23',weight:60},
    {id:'b',profile_id:'new',date:'2026-12-23',weight:61,recorded_at:'2026-12-23T07:20:00Z'},
    {id:'c',profile_id:'ben',date:'2026-12-24',weight:70},
  ];
  const latest = latestWeight(weights, 'new');
  assert.equal(latest.weight, 62);
  assert.equal(weightHistory(weights, 'new', '2026-12-23').records[0].id, latest.id);
  const newPerson = {id:'new',weight:62,goal:'lose',macro_plan:'moderate'};
  const other = {id:'ben',weight:70};
  const next = localWeightResult(weights,newPerson,'2026-12-23',62.8);
  assert.equal(next.synced,true);
  assert.equal(next.profile_weight,62.8);
  const profiles = withProfileWeight([newPerson,other],'new',next.profile_weight);
  assert.deepEqual(profiles[0], {...newPerson,weight:62.8});
  assert.equal(profiles[1],other);
  assert.equal(newPerson.weight,62);
  const historical = localWeightResult(weights,newPerson,'2026-12-22',63);
  assert.equal(historical.synced,false);
  assert.equal(historical.profile_weight,62);
  assert.equal(localWeightResult([],newPerson,'2026-12-22',64).profile_weight,64);
});
