import { estimatedCost, reserveCost, tokens, type Usage } from '../ai-pricing';
import { PlanError } from './generation';

// Process-local safeguards, like nutrition analysis. No prompts, records or credentials in telemetry.
const running = new Set<string>();
const requests = new Map<string, number[]>();
const day = 86400000;
export function startGeneration(owner: string) {
  const now = Date.now();
  if (running.has(owner)) throw new PlanError('กำลังสร้างแผนในบัญชีนี้ กรุณารอผลก่อน', 429);
  for (const [key, times] of requests) if (!times.some((t) => now - t < day)) requests.delete(key);
  const recent = (requests.get(owner) ?? []).filter((t) => now - t < day);
  if (
    recent.filter((t) => now - t < 60000).length >= 4 ||
    recent.length >= 24 ||
    (!recent.length && requests.size >= 1000)
  )
    throw new PlanError('ถึงขีดจำกัดการสร้างแผนชั่วคราว ลองใหม่ภายหลังหรือจัดแผนเอง', 429);
  requests.set(owner, [...recent, now]);
  running.add(owner);
  return () => running.delete(owner);
}

let month = { key: '', usd: 0 };
export function reserveGeneration(model: string, requestBytes: number, maxTokens: number) {
  const key = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' })
    .format(new Date())
    .slice(0, 7);
  if (month.key !== key) month = { key, usd: 0 };
  const bucket = month;
  const raw = process.env.OPENAI_TRAINING_MONTHLY_USD?.trim();
  // Conservative text-only reservation. Retain the reservation if a request times out.
  const reserved = reserveCost(model, requestBytes + 1024, maxTokens);
  if (raw) {
    const limit = Number(raw);
    if (!Number.isFinite(limit) || limit < 0 || reserved === null)
      throw new PlanError('กรุณาตรวจงบและรุ่น AI ที่ตั้งค่าไว้', 503);
    if (bucket.usd + reserved > limit)
      throw new PlanError('งบ AI สำหรับแผนฝึกไม่พอสำหรับคำขอนี้ ยังจัดแผนเองได้', 429);
  }
  bucket.usd += reserved ?? 0;
  return (status: number, usage?: Usage) => {
    const cost = estimatedCost(model, usage);
    const rejected = status >= 400 && status < 500;
    if (cost !== null || rejected) bucket.usd += (cost ?? 0) - (reserved ?? 0);
    console.info('training_ai_usage', {
      model,
      status,
      input: tokens(usage?.input_tokens) ? usage.input_tokens : null,
      output: tokens(usage?.output_tokens) ? usage.output_tokens : null,
      estimated_usd: cost,
    });
  };
}
