import type { Feedback } from './history';
import { allowed, exercise, type Limits } from './catalog';
import { checkPlan, inRange, planItem, type Option, type PlanItem, type SavedPlan } from './plans';

export type SetLog = { id: string; kg: string; reps: string; other: string; rpe: string; done: boolean };
export type Block = {
  id: string;
  slot: number | null;
  actual: Option;
  sets: SetLog[];
  state: 'open' | 'swapped' | 'skipped';
  reason: string;
  pain: string;
  severity: string;
  target: PlanItem;
};
export type Workout = { blocks: Block[]; restUntil: number | null; feedback?: Feedback };
export type Session = {
  id: string;
  plan_id: string;
  version: number;
  change_id: string;
  started_at: string;
  ended_at: string | null;
  data: Workout;
};

export function setDraft(o: Option, reps: number): SetLog {
  return {
    id: crypto.randomUUID(),
    kg: o.kg?.toString() ?? '',
    reps: String(reps),
    other: exercise(o.exercise).unilateral ? String(reps) : '',
    rpe: '',
    done: false,
  };
}
function block(target: PlanItem, slot: number | null, o: Option, count: number): Block {
  return {
    id: crypto.randomUUID(),
    slot,
    actual: o,
    sets: Array.from({ length: count }, () => setDraft(o, target.reps)),
    target,
    state: 'open',
    reason: '',
    pain: '',
    severity: '',
  };
}
export function startWorkout(row: SavedPlan, profile: Limits): Session {
  if (!row.approved) throw Error('กรุณายืนยันแผนก่อนเริ่มฝึก');
  checkPlan(row.data, profile);
  const blocks = row.data.items.map((x, i) => block(x, i, x.options[0], x.sets));
  return {
    id: crypto.randomUUID(),
    plan_id: row.id,
    version: 1,
    change_id: crypto.randomUUID(),
    started_at: new Date().toISOString(),
    ended_at: null,
    data: { blocks, restUntil: null },
  };
}
export function addMove(w: Workout, id: string, profile: Limits) {
  if (!allowed(exercise(id), profile) || w.blocks.length >= 80) throw Error('เพิ่มท่านี้ไม่ได้');
  const item = planItem(id, profile);
  return { ...w, blocks: [...w.blocks, block(item, null, item.options[0], item.sets)] };
}
export function swap(w: Workout, index: number, option: Option, profile: Limits): Workout {
  const current = w.blocks[index];
  if (
    current.state !== 'open' ||
    current.actual.exercise === option.exercise ||
    !allowed(exercise(option.exercise), profile) ||
    w.blocks.length >= 80
  )
    throw Error('เลือกท่าอื่นที่ตรงกับข้อจำกัด');
  const done = current.sets.filter((s) => s.done);
  const remaining = current.sets.length - done.length;
  if (!remaining) throw Error('ทำครบทุกเซ็ตแล้ว เพิ่มท่าใหม่ได้ด้านล่าง');
  const next = block(current.target, current.slot, option, remaining);
  const blocks = [...w.blocks];
  blocks.splice(index, 1, { ...current, sets: done, state: 'swapped' }, next);
  return { ...w, blocks };
}
export function checkSet(row: SetLog, id: string) {
  const ex = exercise(id);
  if (
    ex.gear !== 'body' &&
    (!row.kg.trim() || !Number.isFinite(+row.kg) || +row.kg < 0 || +row.kg > 2000)
  )
    throw Error('กรอกน้ำหนัก 0–2,000 กก.');
  if (
    ex.unilateral
      ? !row.reps ||
        !row.other ||
        !inRange(+row.reps, 0, 1000) ||
        !inRange(+row.other, 0, 1000) ||
        +row.reps + +row.other < 1
      : !inRange(+row.reps, 1, 1000)
  )
    throw Error('ตรวจจำนวนครั้งที่ทำจริง');
  if (row.rpe !== '' && !inRange(+row.rpe, 1, 10)) throw Error('RPE ต้องอยู่ในช่วง 1–10');
}
export function markSet(w: Workout, index: number, at: number, limits: Limits, now: number): Workout {
  const b = w.blocks[index],
    row = b.sets[at];
  if (b.state !== 'open') throw Error('ท่านี้ปิดแล้ว');
  if (!row.done) {
    if (!allowed(exercise(b.actual.exercise), limits))
      throw Error('งดท่านี้ตามโปรไฟล์ กรุณาข้ามหรือเปลี่ยนท่า');
    checkSet(row, b.actual.exercise);
  }
  const blocks = [...w.blocks];
  blocks[index] = { ...b, sets: b.sets.map((r, i) => (i === at ? { ...r, done: !row.done } : r)) };
  return { ...w, blocks, restUntil: row.done || !b.target.rest ? null : now + b.target.rest * 1000 };
}
export function clockText(seconds: number) {
  const n = Math.max(0, Math.floor(seconds));
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .slice(n >= 3600 ? 0 : 1)
    .map((x) => String(x).padStart(2, '0'))
    .join(':');
}
