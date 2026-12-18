import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moduleUrl } from './ts-module.mjs';
const { exercise, exercises, alternatives, allowed } = await import(
  await moduleUrl('../lib/training/catalog.ts')
);
const { defaults, checkFitness } = await import(await moduleUrl('../lib/training/profile.ts'));
test('library IDs are stable, equipment, specific restrictions and movement exclusions apply to alternatives', () => {
  assert.equal(new Set(exercises.map((x) => x.id)).size, exercises.length);
  const p = defaults();
  assert.throws(() => checkFitness(p));
  p.goal = 'Strength';
  checkFitness(p);
  assert.deepEqual(
    alternatives(exercise('chest'), p).map((x) => x.id),
    ['db-chest', 'cable-chest'],
  );
  p.blocked.push('db-chest');
  p.gear = ['machine', 'dumbbell'];
  assert.equal(alternatives(exercise('chest'), p).length, 0);
  p.patterns = ['ดันแนวนอน'];
  assert.equal(allowed(exercise('chest'), p), false);
  assert.equal(allowed(exercise('chest'), defaults()), true);
});
test('storage keys separate accounts and profile UUIDs', async () => {
  const { scopeKey } = await import(await moduleUrl('../lib/training/storage.ts'));
  assert.equal(
    new Set(
      [
        ['a', 'new'],
        ['b', 'new'],
        ['a', 'ben'],
      ].map(([owner, person]) => scopeKey({ owner, person })),
    ).size,
    3,
  );
});

test('history exclusions apply to primary and substitute choices independently of symptom scores',()=>{
 const p={...defaults(),historyBlocks:['db-chest','reverse-fly','negative-pullup']};
 assert.equal(allowed(exercise('reverse-fly'),p),false);
 assert.equal(allowed(exercise('negative-pullup'),p),false);
 assert.ok(!alternatives(exercise('chest'),p).some(x=>x.id==='db-chest'));
 assert.equal(allowed(exercise('reverse-fly'),defaults()),true);
})
