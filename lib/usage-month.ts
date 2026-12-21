import type { Feature } from './ai-pricing';

export const monthlyBudget = 100;
export type UsageRow = {
  usage_day: string;
  feature: Feature;
  model: string;
  calls: number;
  unpriced: number;
  input_tokens: number;
  output_tokens: number;
  cost_nanos: number;
};

export function currentMonth(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
  }).format(now);
}
export function monthOffset(month: string, amount: number) {
  const date = new Date(month + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + amount);
  return date.toISOString().slice(0, 7);
}

export function money(nanos: number) {
  if (nanos > 0 && nanos < 50000) return '< $0.0001';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(nanos / 1e9);
}

export function total(rows: UsageRow[]) {
  return rows.reduce(
    (sum, row) => ({
      calls: sum.calls + row.calls,
      missing: sum.missing + row.unpriced,
      input: sum.input + row.input_tokens,
      output: sum.output + row.output_tokens,
      nanos: sum.nanos + row.cost_nanos,
    }),
    { calls: 0, missing: 0, input: 0, output: 0, nanos: 0 },
  );
}

export function usageSummary(rows: UsageRow[]) {
  const grouped = new Map<string, UsageRow[]>();
  for (const row of rows) {
    if (!grouped.has(row.usage_day)) grouped.set(row.usage_day, []);
    grouped.get(row.usage_day)!.push(row);
  }
  const days = Array.from(grouped, ([day, items]) => ({
    day,
    items,
    ...total(items),
    training: total(items.filter((item) => item.feature === 'training')).nanos,
  })).sort((a, b) => b.day.localeCompare(a.day));
  const sum = total(rows);
  return {
    ...sum,
    days,
    peak: Math.max(1, ...days.map((d) => d.nanos)),
    balance: monthlyBudget * 1e9 - sum.nanos,
    percent: (sum.nanos / 1e9 / monthlyBudget) * 100,
  };
}
