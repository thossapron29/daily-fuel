import type { SupabaseClient } from '@supabase/supabase-js';
import { checkFitness, type Fitness, type FitnessVersion } from './profile';
export type Scope = { db: SupabaseClient | null; owner: string; person: string };
export function scopeKey(s: Scope) {
  return ['dailyfuel', 'training', s.owner, s.person].join(':');
}
export function localRows<T>(s: Scope, table: string): T[] {
  return JSON.parse(localStorage.getItem(scopeKey(s) + ':' + table) ?? '[]');
}
export function putRows<T>(s: Scope, table: string, rows: T[]) {
  localStorage.setItem(scopeKey(s) + ':' + table, JSON.stringify(rows));
}
export function owned(s: Scope) {
  return { owner_id: s.owner, profile_id: s.person };
}
export async function latestProfile(s: Scope): Promise<FitnessVersion | null> {
  if (!s.db) return localRows<FitnessVersion>(s, 'profiles')[0] ?? null;
  const { data, error } = await s.db
    .from('fitness_profile_versions')
    .select('id,version,data')
    .match(owned(s))
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw Error('โหลดโปรไฟล์ฝึกไม่ได้ ตรวจการเชื่อมต่อและการติดตั้งฐานข้อมูล Training');
  return data;
}
export async function saveFitness(s: Scope, profile: Fitness, revision: number) {
  checkFitness(profile);
  const row = { id: crypto.randomUUID(), version: revision + 1, data: profile };
  if (!s.db) {
    const rows = localRows<FitnessVersion>(s, 'profiles');
    if ((rows[0]?.version ?? 0) !== revision) throw Error('โปรไฟล์เปลี่ยนแล้ว กรุณาโหลดใหม่');
    putRows(s, 'profiles', [row, ...rows]);
  } else {
    const { error } = await s.db.from('fitness_profile_versions').insert({ ...owned(s), ...row });
    if (error)
      throw Error(
        error.code === '23505'
          ? 'มีการแก้ไขจากอีกเครื่อง กรุณาโหลดใหม่'
          : 'บันทึกโปรไฟล์ไม่ได้ กรุณาลองอีกครั้ง',
      );
  }
  return row;
}
