import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { moduleUrl } from './ts-module.mjs';
const { checkPlan, planItem, savePlan, listPlans } = await import(
  await moduleUrl('../lib/training/plans.ts')
);
const { defaults } = await import(await moduleUrl('../lib/training/profile.ts'));
const { saveFitness } = await import(await moduleUrl('../lib/training/storage.ts'));
const { exercises } = await import(await moduleUrl('../lib/training/catalog.ts'));
const fitness = { ...defaults(), goal: 'strength' };
const plan = () => ({
  title: 'Friday',
  date: '2026-12-18',
  split: 'Push',
  items: [planItem('chest', fitness)],
});
test('database exercise metadata matches the application catalog', async () => {
  const sql = await readFile(
    new URL('../supabase/migrations/20261218092926_training_exercise_variants.sql', import.meta.url),
    'utf8',
  );
  assert.ok(
    sql.includes(
      JSON.stringify(
        Object.fromEntries(
          exercises.map((x) => [x.id, [x.gear, x.pattern, x.convention, x.unilateral]]),
        ),
      ),
    ),
  );
});
test('plans validate every option against current restrictions and ranges', () => {
  const p = plan();
  checkPlan(p, fitness);
  assert.throws(() => checkPlan(p, { ...fitness, blocked: ['db-chest'] }));
  for (const [key, value] of [
    ['sets', 0],
    ['reps', 3.1],
    ['rest', -1],
    ['rpe', 11],
    ['options', []],
  ]) {
    const bad = plan();
    bad.items[0][key] = value;
    assert.throws(() => checkPlan(bad, fitness));
  }
  p.items[0].options.push({ exercise: 'push-up', station: '', kg: null });
  assert.throws(() => checkPlan(p, fitness));
});
test('draft becomes immutable on approval, options and profiles stay independent', async (t) => {
  const map = new Map();
  globalThis.localStorage = { getItem: (k) => map.get(k), setItem: (k, v) => map.set(k, v) };
  t.after(() => delete globalThis.localStorage);
  const s = { db: null, owner: 'demo', person: 'ben' };
  const v = await saveFitness(s, fitness, 0);
  const p = plan();
  p.items[0].options[0].kg = 20;
  p.items[0].options[1].kg = 5;
  const draft = await savePlan(s, v, p, false);
  const approved = await savePlan(s, v, p, true, draft);
  assert.equal(draft.id, approved.id);
  await savePlan(s, v, plan(), true, approved);
  const rows = await listPlans(s);
  assert.equal(rows.length, 2);
  assert.deepEqual(
    rows[1].data.items[0].options.map((x) => x.kg),
    [20, 5, null],
  );
  assert.deepEqual(await listPlans({ ...s, person: 'new' }), []);
  await saveFitness(s, { ...fitness, blocked: ['chest'] }, 1);
  await assert.rejects(savePlan(s, v, p, true));
});
