import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moduleUrl } from './ts-module.mjs';

const { trainingToday, datedPlans } = await import(await moduleUrl('../lib/training/today.ts'));
const { clockDay } = await import(await moduleUrl('../lib/training/archive.ts'));
const { listPlans, planPageSize } = await import(await moduleUrl('../lib/training/plans.ts'));
const day = '2026-12-23';
const plan = (id, date, approved = true) => ({ id, approved, data: { date, title: id } });
const today = plan('today', day);
const draft = plan('draft', day, false);
const past = plan('past', '2026-12-22');
const future = plan('future', '2026-12-24');
const completed = (id, ended_at = '2026-12-22T17:01:00Z') => ({ plan_id: id, ended_at });

test('today is a Bangkok day, not the last edited plan or selected food date', () => {
  assert.equal(clockDay(Date.parse('2026-12-22T17:00:00Z')), day);
  const rows = [past, future, draft, today];
  const result = trainingToday(day, rows, []);
  assert.equal(result.featured, today);
  assert.deepEqual(result.others, [past, future, draft]);
  assert.equal(trainingToday(day, [past, future], []).featured, undefined);
  assert.equal(trainingToday(day, [past, draft], []).featured, draft);
  assert.equal(trainingToday(day, rows, [completed('today', '2026-12-22T16:59:59Z')]).featured, today);
});

test('a finished session is not prompted again when other sessions are due', () => {
  const second = plan('second', day);
  const done = completed('today');
  assert.equal(trainingToday(day, [today, second], [done]).featured, second);
  const result = trainingToday(day, [draft, today], [done]);
  assert.equal(result.featured, undefined);
  assert.deepEqual(result.completed, [done]);
  assert.deepEqual(result.others, [draft, today]);
});

test('date lookup reaches past the first page without double-counting moved drafts', async (t) => {
  const all = [
    ...Array.from({ length: planPageSize }, (_, i) => plan(String(i), future.data.date)),
    today,
  ];
  const scope = { db: null, owner: 'demo', person: 'new' };
  globalThis.localStorage = {
    getItem: (key) => (key === 'dailyfuel:training:demo:new:plans' ? JSON.stringify(all) : null),
  };
  t.after(() => delete globalThis.localStorage);
  const page = await listPlans(scope);
  const scheduled = await datedPlans(scope, day);
  assert.equal(page.length, planPageSize);
  assert.deepEqual(trainingToday(day, page, [], scheduled).featured, today);
  const edited = plan('draft', '2026-12-25', false);
  assert.equal(trainingToday(day, [edited], [], [draft]).featured, undefined);
  assert.deepEqual(trainingToday(day, [today], [], scheduled).others, []);
  assert.deepEqual(await datedPlans({ ...scope, person: 'ben' }, day), []);
});
