import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moduleUrl } from './ts-module.mjs';
const { startWorkout, markSet, swap, addMove, checkSet, clockText } = await import(
  await moduleUrl('../lib/training/session.ts')
);
const { planItem } = await import(await moduleUrl('../lib/training/plans.ts'));
const { defaults } = await import(await moduleUrl('../lib/training/profile.ts'));
const { reconcile, Conflict } = await import(await moduleUrl('../lib/training/outbox.ts'));
const fitness = defaults();
const item = planItem('chest', fitness);
item.options[0].kg = 40;
item.options[1].kg = 10;
const plan = {
  id: 'p',
  approved: true,
  data: { title: 'Example', split: 'Push', date: '2026-12-17', items: [item] },
};
test('a plan must be approved and still compatible before starting', () => {
  assert.throws(() => startWorkout({ ...plan, approved: false }, fitness));
  assert.throws(() => startWorkout(plan, { ...fitness, blocked: ['db-chest'] }));
});
test('substitution preserves completed IDs, original device and weight; timer uses absolute time', () => {
  const initial = startWorkout(plan, fitness);
  const first = markSet(initial.data, 0, 0, fitness, 1000);
  assert.equal(clockText((first.restUntil - 46000) / 1000), '00:45');
  assert.equal(clockText((first.restUntil - 99000) / 1000), '00:00');
  const second = markSet(first, 0, 1, fitness, 100000);
  assert.throws(() => swap(second, 0, item.options[1], { ...fitness, blocked: ['db-chest'] }));
  const moved = swap(second, 0, item.options[1], fitness);
  assert.deepEqual(moved.blocks[0].sets, second.blocks[0].sets.slice(0, 2));
  assert.equal(moved.blocks[0].actual.exercise, 'chest');
  assert.equal(moved.blocks[1].sets.length, 1);
  assert.equal(moved.blocks[1].sets[0].kg, '10');
  assert.equal(moved.blocks[1].slot, 0);
  assert.equal(addMove(moved, 'squat', fitness).blocks[2].slot, null);
  assert.throws(() => markSet(moved, 0, 0, fitness, 0));
  assert.throws(() => checkSet({ ...moved.blocks[1].sets[0], kg: '' }, 'db-chest'));
  assert.equal(plan.data.items.length, 1);
});
test('replay after lost reply resolves the acknowledged snapshot or rebases queued local edits only', () => {
  const original = startWorkout(plan, fitness);
  const remote = { ...original, version: 2, change_id: 'sent' };
  const pending = { base: 1, attempt: 'sent', session: { ...original, change_id: 'sent' } };
  assert.equal(reconcile(pending, remote), null);
  const next = { ...pending, session: { ...original, change_id: 'queued' } };
  assert.equal(reconcile(next, remote).base, 2);
  assert.equal(reconcile(next, original), next);
  assert.throws(() => reconcile(next, { ...remote, change_id: 'other device' }), Conflict);
});
