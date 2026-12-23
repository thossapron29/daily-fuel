import { ChevronRight } from 'lucide-react';
import type { HouseholdPerson } from '../lib/household-dashboard';
import { nutritionNumber as n } from '../lib/nutrition-insights';
import Avatar from './avatar';
import { MacroValues } from './dashboard-meals';

export default function PersonSnapshot({ person, openDiary }: {
  person: HouseholdPerson;
  openDiary?: (person: string) => void;
}) {
  const { profile, entries, totals, goal, macros } = person;
  const logged = entries.length > 0;
  const energy = logged ? n(totals.calories) : '—';
  const progress = Math.min(1, Math.max(0, totals.calories / Math.max(1, goal)));
  const angle = progress * Math.PI * 2;
  const gap = goal - totals.calories;
  const gradient = `ring-${profile.id}`;

  return (
    <section className={`person-snapshot person-${profile.id}`} aria-labelledby={`snapshot-${profile.id}`}>
      <div className="person-energy-ring">
        <div className="energy-avatar" aria-hidden="true">
          <svg viewBox="0 0 100 100" fill="none">
            <defs>
              <linearGradient id={gradient} x1="0" x2=".8" y1="1" y2="0">
                <stop stopColor="#6c9dfd"/><stop offset="1" stopColor="#284fae"/>
              </linearGradient>
            </defs>
            <circle cx="50" cy="50" r="45" stroke="var(--track)" strokeWidth="8"/>
            {progress > 0 && <>
              <circle cx="50" cy="50" r="45" stroke={gap < 0 ? 'var(--carbs)' : `url(#${gradient})`}
                strokeWidth="8" pathLength="100" strokeLinecap="round"
                strokeDasharray={`${progress * 100} 100`} transform="rotate(-90 50 50)"/>
              <circle cx={50 + 45 * Math.sin(angle)} cy={50 - 45 * Math.cos(angle)} r="2" fill="white"/>
            </>}
          </svg>
          <Avatar ben={profile.id === 'ben'}/>
        </div>
        <div className="snapshot-copy">
          <div className="daily-heading">
            <h2 id={`snapshot-${profile.id}`} title={profile.name}>{profile.name}</h2>
            {openDiary ? <button className="person-meal-count" aria-label={`ดูบันทึกอาหารของ${profile.name} ${entries.length} รายการ`}
              onClick={() => openDiary(profile.id)}>
              {entries.length} รายการ <ChevronRight size={16}/>
            </button> : <small>{entries.length} รายการ</small>}
          </div>
          <div className="energy-values" role="img"
            aria-label={`${logged ? 'พลังงานที่บันทึก ' + n(totals.calories) : 'ยังไม่มีรายการ'} จากเป้าหมาย ${n(goal)} kcal`}>
            <strong className={energy.length > 7 ? 'long-value' : undefined}>{energy}</strong><small>/ {n(goal)} kcal</small>
          </div>
          <span className={gap < 0 ? 'over-goal' : undefined}>
            {!logged ? 'ยังไม่มีรายการ' : gap === 0 ? 'ถึงเป้าพอดี' :
              `${gap < 0 ? 'เกินเป้า' : 'ห่างจากเป้า'} ${n(Math.abs(gap))} kcal`}
          </span>
        </div>
      </div>
      <MacroValues values={logged ? totals : null} targets={macros} name={profile.name}/>
    </section>
  );
}
