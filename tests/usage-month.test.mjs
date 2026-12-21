import test from 'node:test';
import assert from 'node:assert/strict';
import { moduleUrl } from './ts-module.mjs';
const { monthOffset, currentMonth, usageSummary, money } = await import(
  await moduleUrl('../lib/usage-month.ts')
);

test('Thai months roll over seven hours ahead of UTC', () => {
  assert.equal(currentMonth(new Date('2025-12-31T16:59:59Z')), '2025-12');
  assert.equal(currentMonth(new Date('2025-12-31T17:00:00Z')), '2026-01');
  assert.equal(monthOffset('2026-01', -1), '2025-12');
  assert.equal(monthOffset('2024-02', 1), '2024-03');
});
test('one household total keeps precision, over-budget amounts and unpriced calls', () => {
  const row = {
    usage_day: '2026-01-01',
    feature: 'training',
    model: 'm',
    input_tokens: 1000,
    output_tokens: 500,
    calls: 3,
    unpriced: 1,
    cost_nanos: 82034567,
  };
  const summary = usageSummary([
    row,
    { ...row, feature: 'nutrition', unpriced: 0, cost_nanos: 4000000 },
    { ...row, usage_day: '2026-01-31', cost_nanos: 100000000000 },
  ]);
  assert.equal(summary.calls, 9);
  assert.equal(summary.missing, 2);
  assert.equal(summary.input, 3000);
  assert.equal(summary.output, 1500);
  assert.equal(summary.days.length, 2);
  assert.equal(summary.days[1].training, 82034567);
  assert.equal(summary.days[1].nanos, 86034567);
  assert.equal(summary.days[0].day, '2026-01-31');
  assert.equal(summary.balance, -86034567);
  assert.equal(money(summary.nanos), '$100.086');
  assert.equal(money(1), '< $0.0001');
  assert.equal(usageSummary([]).balance, 100000000000);
  assert.equal(usageSummary([]).calls, 0);
});
