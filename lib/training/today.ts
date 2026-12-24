import { clockDay } from './archive';
import type { HistoryRow } from './history';
import type { SavedPlan } from './plans';
import { localRows, owned, type Scope } from './storage';

// Newest edits come first in the plan archive. A plan scheduled for today
// can be older than the first page, so check its date independently.
export async function datedPlans(scope: Scope, day: string) {
  if (!scope.db) return localRows<SavedPlan>(scope, 'plans').filter((plan) => plan.data.date === day);
  const { data, error } = await scope.db
    .from('workout_plans')
    .select('id,fitness_id,approved,data')
    .match(owned(scope))
    .eq('data->>date', day)
    .order('updated_at', { ascending: false })
    .order('id');
  if (error) throw Error('โหลดแผนของวันนี้ไม่ได้');
  return data as SavedPlan[];
}

export function trainingToday(
  day: string,
  plans: SavedPlan[],
  history: HistoryRow[],
  scheduled: SavedPlan[] = [],
) {
  const byId = new Map<string, SavedPlan>();
  // Prefer edits made since the archive was fetched, including moved drafts.
  for (const plan of [...plans, ...scheduled]) if (!byId.has(plan.id)) byId.set(plan.id, plan);
  const completed = history.filter((row) => row.ended_at && clockDay(Date.parse(row.ended_at)) === day);
  const finished = new Set(completed.map((row) => row.plan_id));
  const todays = [...byId.values()].filter((row) => row.data.date === day);
  const ready = todays.find((row) => row.approved && !finished.has(row.id));
  const draft = todays.find((row) => !row.approved);
  const featured = ready ?? (completed.length ? undefined : draft);
  return {
    featured,
    completed,
    finished,
    others: [...byId.values()].filter((row) => row !== featured),
  };
}
