import type { Scope } from './storage';
import { owned } from './storage';
import { exercises } from './catalog';
import type { TrainingHistory } from './generation';
import { shiftDays, weekDates } from '../overview';

type SetRecord = {
  completed?: boolean;
  reps?: number | null;
  weight_kg?: number;
  parts?: number[];
  pin?: string;
  bodyweight?: boolean;
  seconds?: number;
  meters?: number;
  kcal?: number;
  role?: 'warmup' | 'drop' | 'recorded';
};
export type ImportedMove = {
  name: string;
  exercise_id?: string;
  status?: 'transcribed' | 'confirmed' | 'review' | 'missing' | 'skipped';
  weight_convention: string;
  sets: SetRecord[];
  pain?: string;
  sides?: string;
  missing_load?: boolean;
};
type Observation = {
  name?: string;
  exercises?: ImportedMove[];
  duration_seconds?: number;
  session_rpe?: number;
  metric_sources?: Record<string, string>;
  distance_km?: number;
  active_kcal?: number;
  avg_hr_bpm?: number;
  treadmill?: { duration_seconds?: number; distance_km?: number };
  apple_watch?: { duration_seconds?: number; distance_km?: number };
  device?: string;
  fields?: Record<string, string>;
  weight_kg?: number;
  muscle_kg?: number;
  fat_pct?: number;
  systolic_mmhg?: number;
  diastolic_mmhg?: number;
  pulse_bpm?: number;
  motion_flag?: boolean;
  site?: string;
  trigger?: string;
  pain_during_exercise_0_to_10?: number;
  pain_afterward_0_to_10?: number;
  pain_during_push_day_0_to_10?: number;
  height_cm?: number;
  strength_training_days_per_week_goal?: number;
  strength_session_duration_minutes_target?: number;
};
export const kinds = {
  strength: 'เวท',
  pt: 'สมุด PT',
  cardio: 'คาร์ดิโอ',
  injury: 'อาการเจ็บ',
  inbody: 'InBody',
  blood_pressure: 'ความดัน',
  profile: 'ข้อมูลตั้งต้น',
};
export type ArchiveRow = {
  source_key: string;
  kind: keyof typeof kinds;
  observed_on: string;
  local_time: string | null;
  source_page: number | null;
  verification: 'logged' | 'attendance' | 'partial' | 'transcribed' | 'review';
  payload: Observation;
};

export async function loadArchive(scope: Scope): Promise<ArchiveRow[]> {
  if (!scope.db) return [];
  const records: ArchiveRow[] = [];
  for (let offset = 0; ; offset += 200) {
    const { data, error } = await scope.db
      .from('fitness_history')
      .select('source_key,kind,observed_on,local_time,source_page,verification,payload')
      .match(owned(scope))
      .order('observed_on', { ascending: false })
      .order('local_time', { ascending: false })
      .order('source_key')
      .range(offset, offset + 199);
    if (error) throw Error('โหลดประวัตินำเข้าไม่ได้');
    records.push(...(data as ArchiveRow[]));
    if (data.length < 200) return records;
  }
}

export function performance(move: ImportedMove, source: ArchiveRow['kind']) {
  if (move.status === 'skipped' || move.status === 'missing' || move.status === 'review') return [];
  return move.sets.filter(
    (s) =>
      s.role !== 'warmup' &&
      Number.isSafeInteger(s.reps) &&
      Number(s.reps) > 0 &&
      (source === 'strength' ? s.completed === true : s.completed !== false),
  );
}
export function clockDay(now: number) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(now);
}
export function secondsToTime(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

export type Reference = {
  on: string;
  source: 'app' | 'pt' | 'strength';
  page?: number;
  sets: number;
  reps: number[];
  perSideMinimum?: boolean;
  referenceKg?: number;
};
type MovementStat = { sessions: number; sets: number; last: Reference };
function isFinitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}
function scanMinutes(row: ArchiveRow) {
  const { device, weight_kg, muscle_kg, fat_pct } = row.payload;
  if (!device || !row.local_time || ![weight_kg, muscle_kg, fat_pct].every(isFinitePositive))
    return NaN;
  const [hours, minutes] = row.local_time.split(':').map(Number);
  return hours * 60 + minutes;
}
export function summarizeArchive(
  rows: ArchiveRow[],
  native: TrainingHistory[],
  now: number,
  includeBody = false,
) {
  const today = clockDay(now);
  const weekStart = weekDates(today)[0];
  const recentFrom = shiftDays(today, -27);
  const stats = new Map<string, MovementStat>();
  const seen = new Set<string>();
  const present = new Set<string>();
  const activePain = new Set<string>();
  const days = new Set<string>();
  const recent: { daysAgo: number; exercises: string[]; fatigue: number | null; rpe: number | null }[] =
    [];
  const cardio = { sessions: 0, weekMinutes: 0, recentMinutes: 0 };
  const sources = { pt: 0, strength: 0, app: 0, attendance: 0, inbody: 0, injury: 0, cardio: 0 };
  const scheduled = new Set<string>();
  const scans: ArchiveRow[] = [];
  const patterns = { pushWithLegs: 0, pullWithLegs: 0 };
  type Exposure = {
    sessions: number;
    sets: number;
    latestDaysAgo: number;
    recentRecorded?: { kg: number; reps: number }[];
  };
  const conventional = new Map<string, Exposure>();
  // Count prior exposure to other lifts without copying barbell loads to machines.
  const referenceNames: Record<string, string> = {
    'OPB Squat': 'barbellSquat',
    'OPB Bench Press': 'barbellBench',
    'OPB Deadlift': 'barbellDeadlift',
    'Trap Bar Deadlift': 'trapBarDeadlift',
    'OPB Stiff Leg Deadlift': 'stiffLegDeadlift',
    'Smith Machine Hip Thrust': 'smithHipThrust',
  };
  function add(id: string, ref: Reference, sessionKey: string) {
    const key = sessionKey + ':' + id;
    const prior = stats.get(id);
    if (!prior) stats.set(id, { sessions: 1, sets: ref.sets, last: ref });
    else {
      if (!seen.has(key)) prior.sessions++;
      prior.sets += ref.sets;
      if (ref.on > prior.last.on) prior.last = ref;
    }
    seen.add(key);
  }
  for (const row of native) {
    const time = Date.parse(row.ended_at);
    if (!row.ended_at || !Number.isFinite(time) || time > now) continue;
    const on = clockDay(time);
    let valid = false;
    for (const b of row.data.blocks) {
      const x = exercises.find((x) => x.id === b.actual.exercise);
      if (!x) continue;
      // Targets in unilateral exercises are per side, unlike volume totals.
      const reps = b.sets
        .filter((s) => s.done && (+s.reps > 0 || (x.unilateral && +s.other > 0)))
        .map((s) => (x.unilateral ? Math.min(+s.reps, +s.other) : +s.reps))
        .filter((n) => Number.isInteger(n) && n >= 0);
      if (!reps.length) continue;
      valid = true;
      present.add(on + ':' + x.id);
      add(
        x.id,
        { on, source: 'app', sets: reps.length, reps, perSideMinimum: x.unilateral },
        row.ended_at,
      );
    }
    if (valid) {
      sources.app++;
      days.add(on);
    }
  }
  for (const row of rows) {
    if (row.observed_on > today || row.verification === 'review' || scheduled.has(row.source_key))
      continue;
    scheduled.add(row.source_key);
    const on = row.observed_on;
    const dateAge = (Date.parse(today) - Date.parse(on)) / 86400000;
    const d = row.payload;
    if (row.kind === 'cardio' && isFinitePositive(d.duration_seconds)) {
      sources.cardio++;
      if (on >= recentFrom) {
        cardio.sessions++;
        cardio.recentMinutes += d.duration_seconds;
      }
      if (on >= weekStart) cardio.weekMinutes += d.duration_seconds;
    }
    if (row.kind === 'injury') sources.injury++;
    if (row.kind === 'inbody') {
      sources.inbody++;
      scans.push(row);
    }
    if (row.kind !== 'pt' && row.kind !== 'strength') continue;
    if (row.verification === 'attendance') {
      sources.attendance++;
      continue;
    }
    let hasWork = false;
    const ids = new Set<string>();
    let knee = false,
      hinge = false;
    for (const move of d.exercises ?? []) {
      const x = exercises.find((x) => x.id === move.exercise_id);
      if (x && move.pain && on >= recentFrom) activePain.add(x.pattern);
      const sets = performance(move, row.kind);
      if (!sets.length) continue;
      if (x && present.has(on + ':' + x.id)) continue;
      hasWork = true;
      if (Object.hasOwn(referenceNames, move.name)) {
        const key = referenceNames[move.name];
        const older = conventional.get(key);
        const recorded =
          move.weight_convention === 'total' && move.name.startsWith('OPB ')
            ? sets
                .filter((s) => s.role !== 'drop' && isFinitePositive(s.weight_kg))
                .map((s) => ({ kg: s.weight_kg!, reps: s.reps! }))
                .slice(0, 6)
            : [];
        conventional.set(key, {
          recentRecorded:
            older && older.latestDaysAgo <= dateAge
              ? older.recentRecorded
              : recorded.length
                ? recorded
                : undefined,
          sessions: (older?.sessions ?? 0) + 1,
          sets: (older?.sets ?? 0) + sets.length,
          latestDaysAgo: Math.min(older?.latestDaysAgo ?? Infinity, dateAge),
        });
      }
      knee ||= [
        'OPB Squat',
        'OPB Squat (Full ROM)',
        'Leg Lunge',
        'DB Leg Lunge',
        'Machine Squat',
      ].includes(move.name);
      hinge ||= [
        'OPB Deadlift',
        'OPB Stiff Leg Deadlift',
        'DB Stiff Leg Deadlift',
        'Trap Bar Deadlift',
        'Leg Curl',
      ].includes(move.name);
      if (!x) continue;
      ids.add(x.id);
      // PT weights remain historical evidence only. A machine without the same
      // station and a comparable setup cannot supply a starting load.
      const first = sets[0];
      const load =
        row.kind === 'strength' &&
        move.weight_convention === 'per_dumbbell' &&
        x.convention === 'perHand' &&
        !x.unilateral &&
        first.role !== 'drop' &&
        isFinitePositive(first.weight_kg) &&
        first.weight_kg <= 2000
          ? first.weight_kg
          : undefined;
      add(
        x.id,
        {
          on,
          source: row.kind,
          page: row.source_page ?? undefined,
          sets: sets.length,
          reps: sets.map((s) => s.reps!),
          referenceKg: load,
        },
        row.source_key,
      );
    }
    if (!hasWork) continue;
    sources[row.kind]++;
    days.add(on);
    if (on >= recentFrom && ids.size)
      recent.push({ daysAgo: dateAge, exercises: [...ids], fatigue: null, rpe: d.session_rpe ?? null });
    if (
      d.name?.startsWith('Push') &&
      (knee || ['press', 'leg-extension', 'squat', 'lunge'].some((id) => ids.has(id)))
    )
      patterns.pushWithLegs++;
    if (d.name?.startsWith('Pull') && (hinge || ['rdl', 'leg-curl', 'bridge'].some((id) => ids.has(id))))
      patterns.pullWithLegs++;
  }
  cardio.weekMinutes = Math.round(cardio.weekMinutes / 60);
  cardio.recentMinutes = Math.round(cardio.recentMinutes / 60);
  scans.sort((a, b) => b.observed_on.localeCompare(a.observed_on));
  const latest = scans[0];
  // Only compare readings from one device at roughly the same time of day.
  const pair =
    includeBody && latest &&
    scans.find(
      (row) =>
        row.observed_on < latest.observed_on &&
        row.payload.device === latest.payload.device &&
        Math.abs(scanMinutes(row) - scanMinutes(latest)) <= 120,
    );
  const body =
    pair
      ? {
          ageDays: (Date.parse(today) - Date.parse(latest.observed_on)) / 86400000,
          changeKg: {
            muscle: Number((latest.payload.muscle_kg! - pair.payload.muscle_kg!).toFixed(1)),
            weight: Number((latest.payload.weight_kg! - pair.payload.weight_kg!).toFixed(1)),
          },
          fatPercentPointChange: Number((latest.payload.fat_pct! - pair.payload.fat_pct!).toFixed(1)),
        }
      : undefined;
  return {
    stats,
    activePain,
    recent,
    sources,
    days: days.size,
    patterns,
    conventional: Object.fromEntries(conventional),
    cardio,
    body,
  };
}
