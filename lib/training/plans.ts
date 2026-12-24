import { exercise, exercises, allowed, alternatives, splits, type Limits, type Split } from './catalog';
import { validSelectedDay } from '../tab-paths';
import { localRows, putRows, owned, latestProfile, type Scope } from './storage';
import type { FitnessVersion } from './profile';

export type Option = { exercise: string; station: string; kg: number | null };
export type PlanItem = {
  options: Option[];
  sets: number;
  reps: number;
  rest: number;
  rpe: number | null;
  note: string;
};
export type Plan = { date: string; title: string; split: Split; items: PlanItem[]; origin?: 'ai' };
export type SavedPlan = { id: string; fitness_id: string; approved: boolean; data: Plan };
export function option(id: string): Option {
  return { exercise: id, station: '', kg: null };
}
export function planItem(id: string, profile: Limits): PlanItem {
  return {
    options: [option(id), ...alternatives(exercise(id), profile).map((x) => option(x.id))],
    sets: 3,
    reps: 10,
    rest: 90,
    rpe: null,
    note: '',
  };
}
export function estimateMinutes(items: Plan['items']) {
  // Approximate 1 min setup per movement, 4 seconds per rep, plus rests between sets.
  const seconds = items.reduce(
    (sum, i) =>
      sum +
      60 +
      i.sets * i.reps * 4 * (exercise(i.options[0].exercise).unilateral ? 2 : 1) +
      (i.sets - 1) * i.rest,
    0,
  );
  return Math.ceil(seconds / 60);
}

export function inRange(n: number, min: number, max: number) {
  return Number.isInteger(n) && n >= min && n <= max;
}
export function checkPlan(p: Plan, profile: Limits) {
  if (
    !p.title.trim() ||
    p.title.length > 100 ||
    !validSelectedDay(p.date) ||
    !splits.includes(p.split) ||
    !inRange(p.items.length, 1, 30)
  )
    throw Error('ใส่ชื่อ วันที่ และเลือก 1–30 ท่า');
  for (const [index, item] of p.items.entries()) {
    const { sets, reps, rest, rpe, options } = item;
    if (
      !inRange(sets, 1, 30) ||
      !inRange(reps, 1, 1000) ||
      !inRange(rest, 0, 3600) ||
      (rpe !== null && !inRange(rpe, 1, 10))
    )
      throw Error('ตรวจจำนวนเซ็ต ครั้ง เวลาพัก และ RPE ของท่าที่ ' + (index + 1));
    if (
      !inRange(options.length, 1, 3) ||
      new Set(options.map((o) => o.exercise)).size !== options.length
    )
      throw Error('ใช้ท่าหลัก 1 ท่าและท่าสำรองไม่ซ้ำกันได้อีก 2 ท่า');
    for (const o of options) {
      const ex = exercise(o.exercise);
      if (!allowed(ex, profile))
        throw Error(ex.name + ' ไม่ตรงกับอุปกรณ์หรือข้อจำกัดล่าสุด กรุณาแก้แผน');
      if (o.kg !== null && (ex.gear === 'body' || !Number.isFinite(o.kg) || o.kg < 0 || o.kg > 2000))
        throw Error('ตรวจน้ำหนักของ ' + ex.name);
      if (o.station.length > 80 || item.note.length > 500)
        throw Error('ชื่อเครื่องหรือหมายเหตุยาวเกินไป');
    }
  }
}
export function choices(profile: Limits) {
  return exercises.filter((x) => allowed(x, profile));
}
export const planPageSize = 20;
export async function listPlans(s: Scope, offset = 0): Promise<SavedPlan[]> {
  if (!s.db) return localRows<SavedPlan>(s, 'plans').slice(offset, offset + planPageSize);
  const { data, error } = await s.db
    .from('workout_plans')
    .select('id,fitness_id,approved,data')
    .match(owned(s))
    .order('updated_at', { ascending: false })
    .order('id')
    .range(offset, offset + planPageSize - 1);
  if (error) throw Error('โหลดแผนไม่ได้ กรุณาลองอีกครั้ง');
  return data;
}
export async function savePlan(
  s: Scope,
  fitness: FitnessVersion,
  plan: Plan,
  approved: boolean,
  draft?: SavedPlan,
) {
  checkPlan(plan, fitness.data);
  if ((await latestProfile(s))?.id !== fitness.id)
    throw Error('โปรไฟล์เปลี่ยนแล้ว โหลดหน้าใหม่เพื่อตรวจข้อจำกัด');
  const editing = draft && !draft.approved;
  const row = {
    id: editing ? draft.id : crypto.randomUUID(),
    fitness_id: fitness.id,
    approved,
    data: plan,
  };
  if (!s.db) {
    const rows = localRows<SavedPlan>(s, 'plans');
    if (editing && rows.find((x) => x.id === row.id)?.approved)
      throw Error('แผนนี้ยืนยันแล้ว โหลดหน้าใหม่');
    putRows(s, 'plans', [row, ...rows.filter((x) => x.id !== row.id)]);
  } else {
    const plans = s.db.from('workout_plans');
    const query = editing
      ? plans
          .update({ data: plan, approved, fitness_id: fitness.id })
          .match({ ...owned(s), id: row.id, approved: false })
      : plans.insert({ ...row, ...owned(s) });
    const { error } = await query.select('id').single();
    if (error) throw Error('บันทึกแผนไม่ได้ ตรวจการเชื่อมต่อและข้อจำกัดล่าสุด');
  }
  return row;
}
