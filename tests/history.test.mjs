import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moduleUrl } from './ts-module.mjs';
const { summary, previous, finishSession, emptyFeedback } = await import(
  await moduleUrl('../lib/training/history.ts')
);
const { startWorkout, markSet } = await import(await moduleUrl('../lib/training/session.ts'));
const { planItem } = await import(await moduleUrl('../lib/training/plans.ts'));
const { defaults } = await import(await moduleUrl('../lib/training/profile.ts'));
const limits = defaults();
limits.gear.push('plate');
function workout(id, kg) {
  const item = planItem(id, limits);
  Object.assign(item.options[0], { kg, station: 'A' });
  const session = startWorkout(
    {
      approved: true,
      id: 'p',
      data: { items: [item], title: 'test', split: 'Custom', date: '2026-12-17' },
    },
    limits,
  );
  session.data = markSet(session.data, 0, 0, limits, 100);
  return session;
}
test('external load counts total, each dumbbell, each plate or unilateral repetitions exactly once', () => {
  assert.equal(summary(workout('chest', 40).data).volume, 400);
  assert.equal(summary(workout('db-chest', 10).data).volume, 200);
  assert.equal(summary(workout('plate-press', 25).data).volume, 500);
  const row = workout('db-row', 10);
  row.data.blocks[0].sets[0].other = '6';
  assert.equal(summary(row.data).volume, 160);
  assert.deepEqual(summary(workout('lunge', null).data), {
    count: 1,
    moves: 1,
    volume: 0,
    bodyReps: 20,
  });
});
test('finishing marks incomplete work, preserves original targets and isolates machine history', () => {
  const s = workout('chest', 40);
  const end = Date.parse(s.started_at) + 60000;
  const result = finishSession(s, { ...emptyFeedback, energy: '0' }, end);
  assert.equal(result.data.feedback.energy, '0');
  assert.equal(result.data.restUntil, null);
  assert.equal(result.data.blocks[0].state, 'skipped');
  assert.equal(s.data.blocks[0].state, 'open');
  assert.equal(summary(result.data).count, 1);
  assert.throws(() => finishSession(result, emptyFeedback, end));
  assert.throws(() => finishSession(s, { ...emptyFeedback, rpe: '11' }, end));
  const device = { exercise: 'chest', station: 'A' };
  assert.equal(previous([result], device).sets.length, 1);
  assert.equal(previous([result], { ...device, station: 'B' }), null);
  assert.equal(previous([result], { ...device, exercise: 'db-chest' }), null);
  assert.equal(previous([s], device), null);
});
