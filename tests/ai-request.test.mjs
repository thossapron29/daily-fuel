import test from 'node:test';
import assert from 'node:assert/strict';
import { moduleUrl } from './ts-module.mjs';
const { requestAI } = await import(await moduleUrl('../lib/ai-request.ts'));

test('metering is per provider attempt, preserves partial costs, and cannot replay a model call', async (t) => {
  const before = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = before;
  });
  const scope = {
    base: 'https://db.invalid',
    headers: { apikey: 'public', Authorization: 'Bearer fixture' },
  };
  const run = () =>
    requestAI(
      { scope, feature: 'nutrition', model: 'gpt-6.2-sol' },
      'provider-key',
      'private payload',
      new AbortController().signal,
    );
  let provider = 0,
    mode = 'lost',
    writes = [];
  globalThis.fetch = async (url, options) => {
    if (url === 'https://api.openai.com/v1/responses') {
      provider++;
      if (mode === 'refused') return Response.json({}, { status: 429 });
      if (mode === 'aborted') throw new DOMException('fixture', 'TimeoutError');
      return Response.json({
        status: 'incomplete',
        usage: { input_tokens: 100, output_tokens: 100 },
        output: 'sensitive',
      });
    }
    assert.equal(url, scope.base + '/rest/v1/ai_usage_events');
    const event = JSON.parse(options.body);
    if (
      options.headers.Authorization !== 'Bearer fixture' ||
      /provider-key|private|sensitive/.test(options.body)
    )
      throw new Error('leak');
    writes.push(event);
    if (mode === 'lost' && writes.length === 1) throw new Error('lost response');
    return new Response(null, { status: mode === 'lost' ? 409 : mode === 'failure' ? 503 : 201 });
  };
  const first = await run();
  assert.equal(first.result.status, 'incomplete');
  assert.equal(provider, 1);
  assert.equal(writes.length, 2);
  assert.deepEqual(writes[0], writes[1]);
  assert.equal(writes[0].cost_nanos, 1200000);
  assert.deepEqual(Object.keys(writes[0]).sort(), [
    'cached_tokens',
    'cost_nanos',
    'event_id',
    'feature',
    'input_tokens',
    'model',
    'output_tokens',
    'write_tokens',
  ]);
  mode = 'failure';
  assert.equal((await run()).result.status, 'incomplete');
  assert.equal(provider, 2);
  assert.notEqual(writes[2].event_id, writes[0].event_id);
  mode = 'refused';
  await run();
  assert.equal(writes.length, 4);
  mode = 'aborted';
  await assert.rejects(run(), { name: 'TimeoutError' });
  assert.equal(writes.length, 5);
  assert.equal(writes[4].cost_nanos, null);
});
