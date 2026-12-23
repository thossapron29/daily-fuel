import type { Profile } from './nutrition';
import { weekDates } from './overview';

export type Weight = { id: string; profile_id: string; date: string; weight: number; recorded_at?: string | null };
export type WeightResult = { synced: boolean; profile_weight: number; recorded_at: string };
export type AddWeight = (value: number) => Promise<WeightResult>;

function newestFirst(a: Weight, b: Weight) {
  // Existing rows have no timestamp. Keep their original order on ties.
  return b.date.localeCompare(a.date)
    || (Date.parse(b.recorded_at ?? '') || 0) - (Date.parse(a.recorded_at ?? '') || 0)
    || (b.recorded_at ?? '').localeCompare(a.recorded_at ?? '');
}

export function latestWeight(weights: Weight[], profileId: string) {
  return weights.reduce<Weight | undefined>((last, item) =>
    item.profile_id === profileId && (!last || newestFirst(item, last) < 0) ? item : last, undefined);
}

export function withProfileWeight(profiles: Profile[], id: string, weight: number) {
  return profiles.map(profile => profile.id === id ? {...profile, weight} : profile);
}

// Mirror log_weight for the local demo. A daily average is for display only.
export function localWeightResult(weights: Weight[], profile: Profile, date: string, value: number): WeightResult {
  const latest = latestWeight(weights, profile.id);
  const synced = !latest || date >= latest.date;
  return { synced, profile_weight: synced ? value : profile.weight, recorded_at: new Date().toISOString() };
}

export function weightHistory(weights: Weight[], profileId: string, day: string) {
  const records = weights.filter(item => item.profile_id === profileId)
    .sort(newestFirst);
  const week = weekDates(day).map(date => {
    const rows = records.filter(row => row.date === date);
    const average = rows.length ? rows.reduce((sum, row) => sum + Number(row.weight), 0) / rows.length : null;
    return { date, count: rows.length, average };
  });
  return { records, week };
}
