import { exercise, conventions } from './catalog';
import { inRange, type Option, type SavedPlan } from './plans';
import { type Session, type Workout, type Block, type SetLog, checkSet } from './session';
import { type Scope, localRows, owned } from './storage';

export type Feedback = {
  rpe: string;
  energy: string;
  fatigue: string;
  pain: string;
  severity: string;
  notes: string;
};
export const emptyFeedback: Feedback = {
  rpe: '',
  energy: '',
  fatigue: '',
  pain: '',
  severity: '',
  notes: '',
};
export function finishSession(session: Session, feedback: Feedback, now: number): Session {
  if (session.ended_at || now < Date.parse(session.started_at)) throw Error('ตรวจเวลาเริ่มและจบการฝึก');
  for (const key of ['rpe', 'energy', 'fatigue', 'severity'] as const) {
    const value = feedback[key];
    if (value !== '' && !inRange(+value, key === 'rpe' ? 1 : 0, 10))
      throw Error('ตรวจระดับความรู้สึกอีกครั้ง');
  }
  const blocks = session.data.blocks.map((block) => {
    for (const row of block.sets) if (row.done) checkSet(row, block.actual.exercise);
    return {
      ...block,
      state:
        block.state === 'open' && block.sets.some((r) => !r.done) ? ('skipped' as const) : block.state,
    };
  });
  return {
    ...session,
    ended_at: new Date(now).toISOString(),
    change_id: crypto.randomUUID(),
    data: { blocks, feedback, restUntil: null },
  };
}
export function summary(work: Workout) {
  let count = 0,
    volume = 0,
    bodyReps = 0,
    moves = 0;
  for (const b of work.blocks) {
    const x = exercise(b.actual.exercise);
    if (b.sets.some((r) => r.done)) moves++;
    for (const row of b.sets) {
      if (!row.done) continue;
      checkSet(row, x.id);
      count++;
      const reps = Number(row.reps) + (x.unilateral ? Number(row.other) : 0);
      if (x.convention === 'body') {
        bodyReps += reps;
        continue;
      }
      const multiplier =
        x.convention === 'perSide' || (x.convention === 'perHand' && !x.unilateral) ? 2 : 1;
      volume += Number(row.kg) * reps * multiplier;
    }
  }
  return { count, moves, volume: Math.round(volume * 1000) / 1000, bodyReps };
}
export function setText(b: Block, row: SetLog) {
  const x = exercise(b.actual.exercise);
  const reps = x.unilateral ? 'ซ้าย ' + row.reps + ' / ขวา ' + row.other : row.reps + ' ครั้ง';
  return (
    (x.gear === 'body' ? '' : row.kg + ' ' + conventions[x.convention] + ' × ') +
    reps +
    (row.rpe ? ' · RPE ' + row.rpe : '')
  );
}
export function previous(history: Session[], actual: Option) {
  const ex = exercise(actual.exercise);
  if (!actual.station.trim() && ['machine', 'cable', 'plate'].includes(ex.gear)) return null;
  for (const session of history) {
    if (!session.ended_at) continue;
    const sets = session.data.blocks
      .filter(
        (b) =>
          b.actual.exercise === actual.exercise && b.actual.station.trim() === actual.station.trim(),
      )
      .flatMap((b) => b.sets.filter((r) => r.done).map((row) => setText(b, row)));
    if (sets.length) return { date: session.started_at, sets };
  }
  return null;
}
export type HistoryRow = Session & { plan: { data: SavedPlan['data'] } };
export const pageSize = 15;
export async function historyPage(s: Scope, offset = 0): Promise<HistoryRow[]> {
  if (!s.db) {
    const plans = localRows<SavedPlan>(s, 'plans');
    return localRows<Session>(s, 'sessions')
      .filter((x) => x.ended_at)
      .slice(offset, offset + pageSize)
      .map((session) => ({ ...session, plan: plans.find((p) => p.id === session.plan_id)! }));
  }
  const { data, error } = await s.db
    .from('workout_sessions')
    .select('id,plan_id,started_at,ended_at,version,change_id,data,plan:workout_plans(data)')
    .match(owned(s))
    .not('ended_at', 'is', null)
    .order('ended_at', { ascending: false })
    .order('id')
    .range(offset, offset + pageSize - 1);
  if (error) throw Error('โหลดประวัติไม่ได้ กรุณาลองอีกครั้ง');
  return data as unknown as HistoryRow[];
}
