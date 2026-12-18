import {
  instructions,
  parseGeneratedPlan,
  parsePlanRequest,
  planSchema,
  prepareTraining,
  PlanError,
  type TrainingHistory,
} from '../../../lib/training/generation';
import type { FitnessVersion } from '../../../lib/training/profile';
import { reserveGeneration, startGeneration } from '../../../lib/training/ai-usage';

export const runtime = 'nodejs';
export const maxDuration = 60;
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

async function generate(
  prepared: ReturnType<typeof prepareTraining>,
  apiKey: string,
  signal: AbortSignal,
) {
  const model = process.env.OPENAI_TRAINING_MODEL?.trim() || 'gpt-5.4-mini';
  const maxTokens = 1800;
  const body = JSON.stringify({
    model,
    store: false,
    max_output_tokens: maxTokens,
    instructions,
    input: JSON.stringify(prepared.context),
    text: {
      format: {
        type: 'json_schema',
        name: 'daily_fuel_workout',
        strict: true,
        schema: planSchema(prepared),
      },
    },
  });
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(35000)]);
  for (let attempt = 0; attempt < 2; attempt++) {
    timeout.throwIfAborted();
    const settle = reserveGeneration(model, Buffer.byteLength(body), maxTokens);
    let status = 0;
    let result;
    try {
      const response = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        cache: 'no-store',
        signal: timeout,
        headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
        body,
      });
      status = response.status;
      if (response.ok) result = await response.json();
    } finally {
      settle(status, result?.usage);
    }
    if (result) return parseGeneratedPlan(result, prepared);
    if (attempt === 0 && [502, 503, 504].includes(status)) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      continue;
    }
    if (status === 429) throw new PlanError('AI ถึงขีดจำกัดการใช้งาน ลองใหม่ภายหลังหรือจัดแผนเอง', 429);
    throw new PlanError('AI ยังสร้างแผนไม่ได้ ลองใหม่ภายหลังหรือจัดแผนเอง', 502);
  }
  throw new PlanError('AI ยังไม่พร้อมใช้งาน', 503);
}

export async function POST(request: Request) {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return reply({ error: 'กรุณาเข้าสู่ระบบก่อนสร้างแผน' }, 401);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return reply({ error: 'ยังไม่ได้ตั้งค่าการเชื่อมต่อบัญชี' }, 503);
  let args;
  try {
    const body = await request.text();
    if (body.length > 512) throw Error();
    args = parsePlanRequest(JSON.parse(body));
  } catch {
    return reply({ error: 'ตรวจโปรไฟล์ รูปแบบ และเวลาฝึก 10–180 นาที' }, 400);
  }
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(50000)]);
  const headers = { apikey: key, Authorization: 'Bearer ' + token };
  async function read(path: string) {
    const response = await fetch(url + path, {
      headers,
      cache: 'no-store',
      signal: AbortSignal.any([signal, AbortSignal.timeout(7000)]),
    });
    if (response.status === 401 || response.status === 403)
      throw new PlanError('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่', 401);
    if (!response.ok) throw new PlanError('โหลดข้อมูลการฝึกไม่สำเร็จ กรุณาลองอีกครั้ง', 503);
    return response.json();
  }
  let release;
  try {
    const user = await read('/auth/v1/user');
    if (typeof user?.id !== 'string' || !user.id) return reply({ error: 'กรุณาเข้าสู่ระบบใหม่' }, 401);
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) return reply({ error: 'ยังไม่ได้เปิดใช้ AI ที่เซิร์ฟเวอร์ ยังจัดแผนเองได้' }, 503);
    release = startGeneration(user.id);
    // Read only the current account's selected profile, using its JWT and database RLS.
    const scoped = { owner_id: 'eq.' + user.id, profile_id: 'eq.' + args.profileId };
    const profilePath =
      '/rest/v1/fitness_profile_versions?' +
      new URLSearchParams({ ...scoped, select: 'id,data', order: 'version.desc', limit: '1' });
    const profiles: FitnessVersion[] = await read(profilePath);
    if (!Array.isArray(profiles) || profiles.length !== 1)
      throw new PlanError('ไม่พบโปรไฟล์ฝึกในบัญชีนี้', 404);
    if (profiles[0].id !== args.fitnessId)
      throw new PlanError('โปรไฟล์มีการเปลี่ยนแปลง กรุณาโหลดหน้าใหม่', 409);
    const now = Date.now();
    const history: TrainingHistory[] = await read(
      '/rest/v1/workout_sessions?' +
        new URLSearchParams({
          ...scoped,
          select: 'ended_at,data,plan:workout_plans(fitness_id)',
          order: 'ended_at.desc',
          ended_at: 'gte.' + new Date(now - 28 * 86400000).toISOString(),
          limit: '8',
        }),
    );
    if (!Array.isArray(history)) throw new PlanError('อ่านประวัติการฝึกไม่ได้', 503);
    const prepared = prepareTraining(args, profiles[0].data, history, now);
    const result = await generate(prepared, apiKey, signal);
    // A profile can change on the other device while the model is responding.
    const latest = await read(profilePath);
    if (latest?.[0]?.id !== args.fitnessId)
      throw new PlanError('ข้อจำกัดการฝึกเปลี่ยนไป กรุณาโหลดหน้าใหม่แล้วสร้างแผนอีกครั้ง', 409);
    return reply(result);
  } catch (error) {
    if (error instanceof PlanError) return reply({ error: error.message }, error.status);
    if (signal.aborted || (error instanceof Error && error.name === 'TimeoutError'))
      return reply({ error: 'สร้างแผนนานเกินไป ลองอีกครั้งหรือจัดแผนเอง' }, 504);
    return reply({ error: 'สร้างแผนไม่ได้ในขณะนี้ ลองอีกครั้งหรือจัดแผนเอง' }, 502);
  } finally {
    release?.();
  }
}
