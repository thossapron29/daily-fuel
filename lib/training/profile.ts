import { equipment, exercises, splits, type Limits, type Split } from './catalog';
export type Fitness = Limits & {
  goal: string;
  gym: string;
  experience: string;
  days: number;
  minutes: number;
  split: Split;
  cardio: number;
  zones: string;
  health: string;
  references: string;
  combined?: boolean;
  cardioProposed?: boolean;
};
export type FitnessVersion = { id: string; version: number; data: Fitness };
export function defaults(): Fitness {
  return {
    goal: '',
    gym: '',
    experience: 'เริ่มต้น',
    days: 3,
    minutes: 45,
    split: 'Full Body',
    cardio: 0,
    zones: '',
    health: '',
    references: '',
    gear: ['machine', 'dumbbell', 'cable', 'body'],
    blocked: [],
    patterns: [],
  };
}
export function checkFitness(p: Fitness) {
  if (
    !p.goal.trim() ||
    !p.gear.length ||
    !p.gear.every((g) => Object.hasOwn(equipment, g)) ||
    !splits.includes(p.split) ||
    !p.blocked.every((id) => exercises.some((x) => x.id === id)) ||
    !p.patterns.every((pattern) => exercises.some((x) => x.pattern === pattern))
  )
    throw Error('ระบุเป้าหมาย อุปกรณ์ และตรวจสอบข้อจำกัด');
  for (const [value, min, max] of [
    [p.days, 1, 7],
    [p.minutes, 1, 600],
    [p.cardio, 0, 10080],
  ]) {
    if (!Number.isInteger(value) || value < min || value > max)
      throw Error('ตรวจจำนวนวันและเวลาอีกครั้ง');
  }
}
