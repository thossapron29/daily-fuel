import test from 'node:test';
import assert from 'node:assert/strict';
import { moduleUrl } from './ts-module.mjs';

const { summarizeArchive, performance, loadArchive } = await import(
  await moduleUrl('../lib/training/archive.ts')
);
const { prepareTraining, assemblePlan } = await import(await moduleUrl('../lib/training/generation.ts'));
const { defaults } = await import(await moduleUrl('../lib/training/profile.ts'));
const now = Date.parse('2024-06-18T12:00:00Z');
const profile = {
  ...defaults(),
  goal: 'general',
  combined: true,
  historyBlocks: ['reverse-fly', 'negative-pullup'],
};
const args = { split: 'Push', readiness: 'normal', minutes: 40 };
const movement = (id, sets = [{ reps: 8, weight_kg: 11 }]) => ({
  exercise_id: id,
  status: 'transcribed',
  name: 'sample',
  weight_convention: 'as_written',
  sets,
});
const item = (key, day, exercises) => ({
  kind: 'pt',
  source_key: key,
  source_page: 9,
  observed_on: day,
  verification: 'transcribed',
  payload: { name: 'Push Day', exercises },
});
const a = item('first', '2023-01-01', [movement('chest'), movement('press')]);
const b = item('second', '2024-06-17', [
  movement('press', [
    { reps: 7, weight_kg: 58 },
    { reps: 5, weight_kg: 65 },
  ]),
]);

test('verified history across years informs candidates without promoting old or unmatched loads', () => {
  const p = prepareTraining(args, profile, [], now, [b, a, b]);
  assert.equal(p.archive.days, 2);
  assert.equal(p.context.splitHistory.pushWithLegs, 2);
  const press = p.context.candidates.find((x) => x.id === 'press');
  assert.equal(press.historical.sessions, 2);
  assert.deepEqual(press.historical.lastReps, [7, 5]);
  assert.equal(press.last.firstSet.kg, null);
  assert.equal(p.context.candidates.find((x) => x.id === 'chest').last, null);
  const result = assemblePlan({ items: [{ exercise: 'press', sets: 2, reps: 6, rest: 60, rpe: 5 }] }, p);
  assert.equal(result.evidence.byExercise.press.page, 9);
  assert.equal(result.evidence.byExercise.press.on, b.observed_on);
  assert.equal(result.plan.items[0].options[0].kg, null);
  assert.ok(
    !prepareTraining(args, { ...profile, combined: false }, [], now, [a]).candidates.some(
      (x) => x.id === 'press',
    ),
  );
});
test('real matching dumbbell sets can be reused on a normal day but not for PT snapshots or machines', () => {
  const logged = {
    ...item('log', '2024-06-16', []),
    kind: 'strength',
    verification: 'logged',
    payload: {
      exercises: [
        {
          ...movement('rdl', [{ reps: 9, weight_kg: 6, completed: true }]),
          weight_convention: 'per_dumbbell',
        },
      ],
    },
  };
  const p = prepareTraining({ ...args, split: 'Pull' }, profile, [], now, [logged]);
  const selected = assemblePlan({ items: [{ exercise: 'rdl', sets: 1, reps: 8, rest: 60, rpe: 5 }] }, p);
  assert.equal(selected.plan.items[0].options[0].kg, 6);
  assert.ok(!p.candidates.some((x) => profile.historyBlocks.includes(x.id)));
  assert.throws(() =>
    assemblePlan({ items: [{ exercise: 'reverse-fly', sets: 1, reps: 6, rest: 60, rpe: 5 }] }, p),
  );
});
test('do not count missing, skipped, warmups, unverified rows, attendance, duplicated live work, or future dates', () => {
  const unknown = movement('rdl', [
    { reps: null, weight_kg: 42 },
    { reps: 12, role: 'warmup' },
    { seconds: 25 },
  ]);
  assert.equal(performance(unknown, 'pt').length, 0);
  const excluded = item('05', '2024-01-01', [
    unknown,
    ...['skipped', 'missing', 'review'].map((status) => ({ ...movement('rdl'), status })),
  ]);
  const rows = [
    excluded,
    { ...a, verification: 'attendance' },
    { ...a, source_key: 'bad', verification: 'review' },
    { ...a, source_key: 'future', observed_on: '2028-01-01' },
    b,
  ];
  const app = [
    {
      ended_at: '2024-06-17T10:20:00Z',
      data: { blocks: [{ actual: { exercise: 'press' }, sets: [{ done: true, reps: '11' }] }] },
    },
  ];
  const result = summarizeArchive(rows, app, now);
  assert.equal(result.days, 1);
  assert.equal(result.sources.pt, 0);
  assert.equal(result.sources.attendance, 1);
  assert.equal(result.stats.get('press').sets, 1);
});
test('one-arm targets use the lower side, and a pain report needs no completed set', () => {
  const block = {
    actual: { exercise: 'db-row', station: '' },
    sets: [{ done: true, reps: '8', other: '6', kg: '5', rpe: '' }],
  };
  const native = [{ ended_at: '2024-06-17T10:20:00Z', data: { blocks: [block] } }];
  const pull = { ...args, split: 'Pull' };
  const p = prepareTraining(pull, profile, native, now);
  const row = p.context.candidates.find((x) => x.id === 'db-row');
  assert.equal(row.last.firstSet.reps, 6);
  assert.deepEqual(row.historical.lastReps, [6]);
  assert.equal(row.historical.perSideMinimum, true);
  const pain = item('pain', '2024-06-17', [{ ...movement('db-row', []), pain: 'sample' }]);
  assert.ok(!prepareTraining(pull, profile, native, now, [pain]).candidates.some((x) => x.id === 'db-row'));
});

test('one canonical cardio duration per session, Monday week and opt-in matching device summaries only', () => {
  const rows = ['2024-06-16', '2024-06-17'].map((day) => ({
    kind: 'cardio',
    source_key: day,
    observed_on: day,
    payload: {
      duration_seconds: 600,
      apple_watch: { duration_seconds: 590 },
      treadmill: { duration_seconds: 600 },
    },
  }));
  const scan = (day, device, time, kg) => ({
    kind: 'inbody',
    source_key: 'body' + day,
    observed_on: day,
    local_time: time,
    payload: { device, weight_kg: kg, muscle_kg: 24, fat_pct: 20, fields: { secret: 'omit' } },
  });
  rows.push(
    scan('2024-06-17', 'X', '09:15', 70),
    scan('2024-06-16', 'Y', '09:00', 80),
    scan('2024-06-12', 'X', '17:05', 75),
    scan('2024-06-11', 'X', '11:16', 73),
    scan('2024-06-10', 'X', '09:15', null),
  );
  const archive = summarizeArchive(rows, [], now, true);
  assert.equal(archive.cardio.weekMinutes, 10);
  assert.equal(archive.cardio.recentMinutes, 20);
  assert.equal(archive.body, undefined);
  const requested = prepareTraining({ ...args, includeBody: true }, profile, [], now, rows);
  const { evidence } = assemblePlan(
    { items: [{ exercise: 'press', sets: 1, reps: 8, rest: 60, rpe: 5 }] },
    requested,
  );
  assert.equal(evidence.bodyRequested, true);
  assert.equal(evidence.bodyUsed, false);
  rows.push(scan('2024-06-01', 'X', '10:00', 68));
  const normal = prepareTraining(args, profile, [], now, rows);
  assert.equal(normal.context.bodyChange, undefined);
  const body = prepareTraining({ ...args, includeBody: true }, profile, [], now, rows).context;
  assert.equal(body.bodyChange.changeKg.weight, 2);
  assert.doesNotMatch(JSON.stringify(body), /secret|systolic|source_key|2024-|device/);
});

test('history reads are bound to the signed-in account and active profile and page past 200', async () => {
  const ranges = [];
  const query = {
    select() {
      return this;
    },
    match(filter) {
      assert.deepEqual(filter, { owner_id: 'owner', profile_id: 'selected' });
      return this;
    },
    order() {
      return this;
    },
    range(start, end) {
      ranges.push([start, end]);
      return { data: Array(start ? 1 : 200).fill(a) };
    },
  };
  const records = await loadArchive({
    owner: 'owner',
    person: 'selected',
    db: {
      from(table) {
        assert.equal(table, 'fitness_history');
        return query;
      },
    },
  });
  assert.equal(records.length, 201);
  assert.deepEqual(ranges, [
    [0, 199],
    [200, 399],
  ]);
});

test('historical barbell evidence counts work sets, not warmups, without transferring weight to machines', () => {
  const ref = {
    ...movement('unknown', [
      { weight_kg: 11, reps: 8, role: 'warmup' },
      { weight_kg: 33, reps: 5 },
    ]),
    name: 'OPB Bench Press',
    weight_convention: 'total',
  };
  const p = prepareTraining(args, profile, [], now, [item('old', '2023-06-01', [ref])]);
  assert.deepEqual(p.context.pastLiftExposure.barbellBench.recentRecorded, [{ kg: 33, reps: 5 }]);
  assert.equal(p.context.candidates.find((x) => x.id === 'chest').last, null);
});

test('the route paginates historical records with the same owner and profile and sends only compact facts', async (t) => {
  const { POST } = await import(await moduleUrl('../app/api/training-plan/route.ts'));
  const owner = 'owner-test',
    profileId = '30000000-0000-4000-8000-000000000001',
    fitnessId = '40000000-0000-4000-8000-000000000001';
  const mock = {
    NEXT_PUBLIC_SUPABASE_URL: 'https://db.invalid',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'fixture',
    OPENAI_API_KEY: 'mock',
    OPENAI_TRAINING_MONTHLY_USD: '',
  };
  const saved = Object.keys(mock).map((k) => [k, process.env[k]]);
  Object.assign(process.env, mock);
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
    for (const [key, value] of saved)
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
  });
  const pages = [];
  let context;
  globalThis.fetch = async (url, opts) => {
    const u = new URL(url);
    if (u.pathname === '/rest/v1/ai_usage_events') return new Response(null, { status: 201 });
    if (u.pathname === '/auth/v1/user') return Response.json({ id: owner });
    if (u.hostname === 'api.openai.com') {
      context = JSON.parse(JSON.parse(opts.body).input);
      return Response.json({
        status: 'completed',
        output: [
          {
            type: 'message',
            content: [
              {
                type: 'output_text',
                text: JSON.stringify({
                  items: [{ exercise: 'press', sets: 1, reps: 8, rest: 60, rpe: 5 }],
                }),
              },
            ],
          },
        ],
      });
    }
    if (
      u.searchParams.get('owner_id') !== 'eq.' + owner ||
      u.searchParams.get('profile_id') !== 'eq.' + profileId ||
      opts.headers.Authorization !== 'Bearer test'
    )
      throw Error('owner mismatch');
    if (u.pathname.endsWith('fitness_profile_versions'))
      return Response.json([{ id: fitnessId, data: profile }]);
    if (u.pathname.endsWith('workout_sessions')) return Response.json([]);
    if (u.pathname.endsWith('fitness_history')) {
      pages.push([u.searchParams.get('offset'), u.searchParams.get('kind')]);
      return Response.json(
        u.searchParams.get('offset') === '0'
          ? Array.from({ length: 100 }, (_, i) => ({
              ...a,
              source_key: 'hidden-' + i,
              verification: 'attendance',
            }))
          : [{ ...b, payload: { ...b.payload, notes: 'never forward' } }],
      );
    }
    throw Error('unexpected request');
  };
  const response = await POST(
    new Request('http://localhost/api/training-plan', {
      method: 'POST',
      headers: { authorization: 'Bearer test' },
      body: JSON.stringify({ ...args, fitnessId, profileId }),
    }),
  );
  assert.equal(response.status, 200);
  assert.deepEqual(
    pages.map((x) => x[0]),
    ['0', '100'],
  );
  assert.ok(pages.every((x) => !x[1].includes('blood_pressure') && !x[1].includes('inbody')));
  assert.equal(context.trainingDaysRecorded, 1);
  assert.doesNotMatch(JSON.stringify(context), /never forward|hidden-|source_key|2024-|owner-test/);
  const { evidence } = await response.json();
  assert.equal(evidence.byExercise.press.page, 9);
  assert.equal(evidence.sources.attendance, 100);
});
