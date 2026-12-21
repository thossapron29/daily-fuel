import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moduleUrl } from './ts-module.mjs';
const { estimatedCost, costNanos, reserveCost, models } = await import(
  await moduleUrl('../lib/ai-pricing.ts')
);

test('standard rates count reasoning once and include discounted reads and cache writes', () => {
  const usage = {
    input_tokens: 12000,
    output_tokens: 1800,
    output_tokens_details: { reasoning_tokens: 800 },
    input_tokens_details: {
      cached_tokens: 4000,
      cache_write_tokens: 7000,
      cache_write_tokens_details: { ttl_30m_tokens: 5000, ttl_12h_tokens: 2000 },
    },
  };
  assert.equal(estimatedCost(models.training, usage), (8000 + 1600 + 50000 + 40000 + 72000) / 1e6);
  assert.equal(estimatedCost(models.nutrition, usage), (2000 + 400 + 12500 + 10000 + 18000) / 1e6);
  assert.equal(reserveCost(models.training, 10000, 1800), 0.172);
  assert.equal(reserveCost(models.nutrition, 4000, 2400), 0.034);
  assert.equal(costNanos('gpt-6.2-sol-2026-11-17', { input_tokens: 1, output_tokens: 1 }), 12000);
  assert.equal(
    costNanos(models.training, { input_tokens: 272001, output_tokens: 2 }),
    272001 * 16000 + 120000,
  );
});

test('missing usage, inconsistent cache counts and unsupported prices stay unknown', () => {
  const usage = { input_tokens: 10, output_tokens: 8 };
  for (const details of [
    { cached_tokens: -1 },
    { cached_tokens: 5, cache_write_tokens: 6 },
    { cache_write_tokens: 2, cache_write_tokens_details: { ttl_30m_tokens: 1, ttl_12h_tokens: 2 } },
  ]) {
    assert.equal(costNanos(models.training, { ...usage, input_tokens_details: details }), null);
  }
  assert.equal(costNanos(models.training), null);
  assert.equal(costNanos('other', usage), null);
});
