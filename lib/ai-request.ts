import { costNanos, tokens, type Feature, type Usage } from './ai-pricing';

export type UsageScope = {
  base: string;
  headers: { apikey: string; Authorization: string };
};

type Meter = {
  scope: UsageScope;
  model: string;
  feature: Feature;
  settle?: (status: number, usage?: Usage) => void;
};

async function recordUsage({ scope, feature, model }: Meter, usage?: Usage) {
  const details = usage?.input_tokens_details;
  const read = details?.cached_tokens ?? 0;
  const writes = details?.cache_write_tokens ?? 0;
  const input = tokens(usage?.input_tokens) ? usage.input_tokens : null;
  const validCache = tokens(read) && tokens(writes) && read + writes <= (input ?? 0);
  // Allowlist only counts and pricing metadata. Postgres derives owner/time from the session.
  const body = JSON.stringify({
    event_id: crypto.randomUUID(),
    feature,
    model,
    input_tokens: input,
    output_tokens: tokens(usage?.output_tokens) ? usage.output_tokens : null,
    cached_tokens: validCache ? read : 0,
    write_tokens: validCache ? writes : 0,
    cost_nanos: costNanos(model, usage),
  });
  // A lost acknowledgement can be retried with the same event ID. Never retry a
  // billable generation to repair a monitoring failure.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(scope.base + '/rest/v1/ai_usage_events', {
        method: 'POST',
        headers: { ...scope.headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body,
        cache: 'no-store',
        signal: AbortSignal.timeout(2500),
      });
      if (response.ok || (attempt > 0 && response.status === 409)) return;
      if (response.status < 500) break;
    } catch {
      // Transient network error. Do not log credentials, prompts or provider payloads.
    }
  }
  console.warn('ai_usage_save_failed', { feature });
}

export async function requestAI(meter: Meter, apiKey: string, body: string, signal: AbortSignal) {
  let status = 0;
  let result;
  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      cache: 'no-store',
      signal,
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body,
    });
    status = response.status;
    if (response.ok) result = await response.json();
    return { status, result };
  } finally {
    // Incomplete/refused output may still be billed. Do this before validation or stale-profile checks.
    meter.settle?.(status, result?.usage);
    if (status === 0 || status >= 500 || (status >= 200 && status < 300)) {
      await recordUsage(meter, result?.usage);
    }
  }
}
