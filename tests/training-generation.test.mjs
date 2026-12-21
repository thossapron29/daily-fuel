import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moduleUrl } from './ts-module.mjs';

const { prepareTraining, parsePlanRequest, assemblePlan, parseGeneratedPlan, planSchema } = await import(
  await moduleUrl('../lib/training/generation.ts')
);
const { estimatedCost } = await import(await moduleUrl('../lib/ai-pricing.ts'));
const { startGeneration } = await import(await moduleUrl('../lib/training/ai-usage.ts'));
const { defaults } = await import(await moduleUrl('../lib/training/profile.ts'));
const { POST } = await import(await moduleUrl('../app/api/training-plan/route.ts'));
const now = Date.parse('2026-12-17T18:00:00Z');
const profile = {
  ...defaults(),
  goal: 'เพิ่มความแข็งแรง',
  gym: 'hidden gym',
  health: 'private note',
  references: 'private reference',
};
const args = {
  profileId: '00000000-0000-4000-8000-000000000001',
  fitnessId: '00000000-0000-4000-8000-000000000002',
  split: 'Push',
  minutes: 45,
  readiness: 'normal',
};
const main = { exercise: 'chest', sets: 3, reps: 10, rest: 90, rpe: 6 };
const input = { items: [main] };
const output = (value = input) => ({
  status: 'completed',
  output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(value) }] }],
  usage: { input_tokens: 200, output_tokens: 100 },
});
function block(id, kg, station = 'A1') {
  return {
    actual: { exercise: id, station, kg: 75 },
    sets: [
      { done: false, kg: '80', rpe: '', reps: '8' },
      { done: true, kg: String(kg), reps: '10', rpe: '6' },
    ],
  };
}
const session = (...blocks) => ({
  ended_at: new Date(now - 3600000).toISOString(),
  plan: { fitness_id: args.fitnessId },
  data: { blocks, feedback: { notes: 'private feedback', fatigue: '3' } },
});

test('inputs contain only owned identifiers and constrained schedule choices', () => {
  assert.deepEqual(parsePlanRequest(args), args);
  for (const bad of [
    null,
    {},
    { ...args, profileId: ['hi'] },
    { ...args, owner_id: 'arbitrary' },
    { ...args, minutes: 0 },
    { ...args, minutes: '30' },
    { ...args, split: 'all' },
    { ...args, readiness: 'intense' },
    { ...args, goal: 'fake' },
  ])
    assert.throws(() => parsePlanRequest(bad));
});

test('approved candidates are split-specific, exclude unavailable and blocked options, and share the response schema', () => {
  for (const [split, id] of [
    ['Push', 'chest'],
    ['Pull', 'curl'],
    ['Lower Body', 'squat'],
    ['Upper Body', 'row'],
    ['Full Body', 'bridge'],
    ['Custom', 'rdl'],
  ]) {
    const p = prepareTraining({ ...args, split }, profile, [], now);
    assert.ok(planSchema(p).properties.items.items.properties.exercise.enum.includes(id));
  }
  const p = prepareTraining(
    args,
    {
      ...profile,
      gear: ['machine', 'dumbbell', 'body'],
      blocked: ['db-chest'],
      patterns: ['ดันเหนือศีรษะ'],
    },
    [],
    now,
  );
  assert.deepEqual(
    p.candidates.map((x) => x.id),
    ['chest', 'push-up', 'pec-deck'],
  );
  const plan = assemblePlan(input, p).plan;
  assert.equal(plan.date, '2026-12-18');
  assert.deepEqual(
    plan.items[0].options.map((o) => o.exercise),
    ['chest', 'push-up'],
  );
  assert.ok(plan.items[0].options.every((o) => o.kg === null));
  assert.throws(() => prepareTraining(args, { ...profile, gear: ['plate'] }, [], now));
});

test('weights use completed performance for the actual option and never mix machines or forward notes', () => {
  const recent = session(block('chest', 35), block('db-chest', 12, ''), block('cable-chest', 17, ''));
  const prepared = prepareTraining(args, profile, [recent], now);
  const { plan, historyCount } = parseGeneratedPlan(output(), prepared);
  assert.equal(historyCount, 1);
  assert.deepEqual(
    plan.items[0].options.map((o) => o.kg),
    [35, 12, null],
  );
  assert.equal(plan.items[0].options[0].station, 'A1');
  assert.equal(plan.origin, 'ai');
  assert.doesNotMatch(JSON.stringify(prepared.context), /A1|private|hidden|00000000/);
  const other = { ...recent, plan: { fitness_id: 'other' } };
  const moved = prepareTraining(args, profile, [other], now);
  assert.equal(assemblePlan(input, moved).plan.items[0].options[0].kg, null);
  assert.equal(
    assemblePlan({ items: [{ ...main, reps: 12 }] }, prepared).plan.items[0].options[0].kg,
    null,
  );
});
test('recent pain excludes the movement including substitutions, no medical text leaves the server', () => {
  const painful = { ...block('db-chest', 10), pain: 'sensitive', severity: '2' };
  const p = prepareTraining(args, profile, [session(painful), session(block('chest', 30))], now);
  assert.throws(() => assemblePlan(input, p));
  assert.ok(!p.candidates.some((x) => x.pattern === 'ดันแนวนอน'));
  assert.doesNotMatch(JSON.stringify(p.context), /sensitive/);
  const stale = prepareTraining(
    args,
    profile,
    [
      { ...session(block('chest', 30)), ended_at: null },
      { ...session(painful), ended_at: '2020-01-01' },
    ],
    now,
  );
  assert.equal(assemblePlan(input, stale).historyCount, 0);
});
test('strict output rejects wrong IDs, duplicates, injected loads, excessive effort and incomplete or refused results', () => {
  const p = prepareTraining(args, profile, [], now);
  for (const value of [
    { items: [] },
    { items: [main, main] },
    { items: [{ ...main, exercise: 'row' }] },
    { items: [{ ...main, kg: 80 }] },
    { items: [{ ...main, rest: -30 }] },
    { items: [{ ...main, rpe: 10 }] },
    { items: [{ ...main, sets: '2' }] },
  ])
    assert.throws(() => assemblePlan(value, p));
  for (const result of [
    { ...output(), status: 'incomplete' },
    { status: 'completed', output: [{ type: 'message', content: [{ type: 'refusal' }] }] },
    null,
  ])
    assert.throws(() => parseGeneratedPlan(result, p));
});
test('time estimate is bounded and light days do not auto-fill an old load', () => {
  const p = prepareTraining({ ...args, minutes: 10 }, profile, [], now);
  const result = assemblePlan(
    { items: ['chest', 'shoulder', 'pushdown'].map((exercise) => ({ ...main, exercise, rest: 180 })) },
    p,
  );
  assert.ok(result.estimatedMinutes <= 10);
  assert.equal(result.plan.items[0].rest, 180);
  const light = prepareTraining(
    { ...args, readiness: 'light' },
    profile,
    [session(block('chest', 40))],
    now,
  );
  assert.throws(() => assemblePlan(input, light));
  const starter = { items: [{ ...main, rpe: 5, sets: 2 }] };
  assert.equal(assemblePlan(starter, light).plan.items[0].options[0].kg, null);
});
test('usage accounts for cached tokens and unknown prices are not reported as zero', () => {
  assert.equal(
    estimatedCost('gpt-5.4-mini', {
      input_tokens: 200,
      output_tokens: 100,
      input_tokens_details: { cached_tokens: 100 },
    }),
    0.0005325,
  );
  assert.equal(estimatedCost('unknown', { input_tokens: 100, output_tokens: 1 }), null);
});

test('route authenticates before generation, scopes reads and rejects stale data and only appends usage metadata', async (t) => {
  const keys = [
    'NEXT_PUBLIC_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'OPENAI_API_KEY',
    'OPENAI_TRAINING_MODEL',
    'OPENAI_TRAINING_MONTHLY_USD',
  ];
  const saved = keys.map((k) => [k, process.env[k]]);
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
    for (const [k, v] of saved) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
  Object.assign(process.env, {
    NEXT_PUBLIC_SUPABASE_URL: 'https://db.invalid',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'publishable',
    OPENAI_API_KEY: 'test-secret',
    OPENAI_TRAINING_MODEL: '',
    OPENAI_TRAINING_MONTHLY_USD: '',
  });
  const call = (body = args, auth = true) =>
    POST(
      new Request('https://app.invalid/api/training-plan', {
        method: 'POST',
        headers: auth ? { authorization: 'Bearer jwt' } : {},
        body: JSON.stringify(body),
      }),
    );
  let requests = [],
    mode = 'success',
    owner = 'test',
    profileReads = 0;
  globalThis.fetch = async (url, opts) => {
    const u = new URL(url);
    requests.push({ url: u, opts });
    if (u.hostname === 'api.openai.com') {
      if (mode === 'bad') return Response.json(output({ items: [{ ...main, exercise: 'unknown' }] }));
      if (mode === 'timeout') throw new DOMException('private', 'TimeoutError');
      if (mode === 'busy') return Response.json({ message: 'private' }, { status: 429 });
      return Response.json(output());
    }
    if (u.pathname === '/rest/v1/ai_usage_events') return new Response(null, { status: 201 });
    if (u.pathname === '/auth/v1/user')
      return mode === 'denied' ? new Response(null, { status: 401 }) : Response.json({ id: owner });
    if (u.pathname === '/rest/v1/fitness_profile_versions') {
      profileReads++;
      const stale = mode === 'stale' || (mode === 'changed' && profileReads > 1);
      return Response.json(
        mode === 'foreign' ? [] : [{ id: stale ? 'out-of-date' : args.fitnessId, data: profile }],
      );
    }
    if (u.pathname === '/rest/v1/workout_sessions' || u.pathname === '/rest/v1/fitness_history')
      return Response.json([]);
    throw Error('unexpected query');
  };
  const noAuth = await call(args, false);
  assert.equal(noAuth.status, 401);
  assert.equal((await call({ ...args, owner_id: 'fake' })).status, 400);
  assert.equal(requests.length, 0);
  const response = await call();
  assert.equal(response.status, 200);
  assert.equal((await response.json()).plan.items[0].options[0].exercise, 'chest');
  assert.match(response.headers.get('cache-control'), /no-store/);
  const modelRequests = requests.filter((r) => r.url.hostname === 'api.openai.com');
  assert.equal(modelRequests.length, 1);
  const req = modelRequests[0].opts;
  assert.equal(req.headers.Authorization, 'Bearer test-secret');
  const sent = JSON.parse(req.body);
  assert.equal(sent.store, false);
  assert.equal(sent.model, 'gpt-6.3-astra');
  assert.equal(sent.max_output_tokens, 8192);
  assert.equal(sent.reasoning.effort, 'medium');
  assert.equal(sent.service_tier, 'default');
  assert.equal(JSON.parse(req.body).text.format.strict, true);
  assert.doesNotMatch(req.body, /private note|private reference|hidden gym|00000000|test-secret/);
  const events = requests.filter((r) => r.url.pathname === '/rest/v1/ai_usage_events');
  assert.equal(events.length, 1);
  assert.equal(JSON.parse(events[0].opts.body).cost_nanos, 5600000);
  for (const { url, opts } of requests.filter((r) => r.url.hostname === 'db.invalid')) {
    assert.equal(opts.headers.Authorization, 'Bearer jwt');
    if (url.pathname === '/rest/v1/ai_usage_events') {
      assert.equal(opts.method, 'POST');
      assert.equal(JSON.parse(opts.body).feature, 'training');
      assert.doesNotMatch(opts.body, /gym|goal|notes|test-secret|profile|owner/);
      continue;
    }
    assert.equal(opts.method ?? 'GET', 'GET');
    if (url.pathname.includes('/rest/')) {
      assert.equal(url.searchParams.get('owner_id'), 'eq.test');
      assert.equal(url.searchParams.get('profile_id'), 'eq.' + args.profileId);
    }
  }
  for (const [condition, status, model] of [
    ['foreign', 404, false],
    ['stale', 409, false],
    ['denied', 401, false],
    ['changed', 409, true],
    ['bad', 502, true],
    ['timeout', 504, true],
    ['busy', 429, true],
  ]) {
    requests = [];
    profileReads = 0;
    mode = condition;
    owner = condition;
    const res = await call();
    assert.equal(res.status, status, condition);
    assert.ok(!(await res.text()).includes('private'));
    assert.equal(
      requests.some((x) => x.url.hostname === 'api.openai.com'),
      model,
      condition,
    );
  }
  owner = 'budget';
  mode = 'success';
  requests = [];
  process.env.OPENAI_TRAINING_MONTHLY_USD = '0';
  assert.equal((await call()).status, 429);
  delete process.env.OPENAI_API_KEY;
  assert.equal((await call()).status, 503);
  assert.ok(!requests.some((x) => x.url.hostname === 'api.openai.com'));
});

test('double clicks do not start another request and the minute quota is scoped to the account', () => {
  const release = startGeneration('same');
  assert.throws(
    () => startGeneration('same'),
    (err) => err.status === 429,
  );
  release();
  for (let i = 0; i < 3; i++) startGeneration('same')();
  assert.throws(
    () => startGeneration('same'),
    (err) => err.status === 429,
  );
  startGeneration('other')();
});
