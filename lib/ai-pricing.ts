// Standard global text rates, in billionths of a US dollar per token.
// https://developers.openai.com/api/docs/pricing
export const models = { training: 'gpt-6.3-astra', nutrition: 'gpt-6.2-sol' } as const;
export type Feature = keyof typeof models;
export type Usage = {
  input_tokens?: number;
  output_tokens?: number;
  input_tokens_details?: {
    cached_tokens?: number;
    cache_write_tokens?: number;
    cache_write_tokens_details?: { ttl_30m_tokens?: number; ttl_12h_tokens?: number };
  };
};

export function tokens(n: unknown): n is number {
  return Number.isSafeInteger(n) && Number(n) >= 0;
}

function rate(model: string) {
  const alias = model.replace(/-\d{4}-\d{2}-\d{2}$/, '');
  if (alias === models.training) return { input: 8000, cached: 400, output: 40000, writes: true };
  if (alias === models.nutrition) return { input: 2000, cached: 100, output: 10000, writes: true };
  if (alias === 'gpt-5.4-mini') return { input: 750, cached: 75, output: 4500, writes: false };
  return null;
}

export function costNanos(model: string, usage?: Usage) {
  const rates = rate(model);
  if (!rates || !tokens(usage?.input_tokens) || !tokens(usage.output_tokens)) return null;
  const { input_tokens: input, output_tokens: output, input_tokens_details: details } = usage;
  const read = details?.cached_tokens ?? 0;
  const breakdown = details?.cache_write_tokens_details;
  const longWrite = breakdown?.ttl_12h_tokens ?? 0;
  const write = details?.cache_write_tokens ?? (breakdown?.ttl_30m_tokens ?? 0) + longWrite;
  const shortWrite = breakdown?.ttl_30m_tokens ?? write - longWrite;
  if (
    ![read, write, shortWrite, longWrite].every(tokens) ||
    read + write > input ||
    shortWrite + longWrite !== write ||
    (write && !rates.writes)
  )
    return null;
  const long = rates.writes && input > 272000;
  // Read/write counts are subsets of input. Reasoning is already included in output.
  const total =
    (rates.input * (input - read - write + shortWrite * 1.25 + longWrite * 2.5) + read * rates.cached) *
      (long ? 2 : 1) +
    output * rates.output * (long ? 1.5 : 1);
  return tokens(total) ? total : null;
}

export function estimatedCost(model: string, usage?: Usage) {
  const nanos = costNanos(model, usage);
  return nanos === null ? null : nanos / 1e9;
}

export function reserveCost(model: string, input: number, output: number) {
  return estimatedCost(model, {
    input_tokens: input,
    input_tokens_details: { cache_write_tokens: rate(model)?.writes ? input : 0 },
    output_tokens: output,
  });
}
