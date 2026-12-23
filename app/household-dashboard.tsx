'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight, CircleAlert, CircleCheck, Sparkles } from 'lucide-react';
import type { Entry, Profile } from '../lib/data';
import { goalOption, macroOption } from '../lib/nutrition';
import { householdDay, type HouseholdPerson } from '../lib/household-dashboard';
import { nutritionNumber as n } from '../lib/nutrition-insights';
import type { AnalysisRequest, AnalysisResult } from '../lib/nutrition-analysis';
import { BodyScaleIcon } from './section-icons';
import Avatar from './avatar';
import NutritionAnalysis from './nutrition-analysis';
import DashboardSheet from './dashboard-sheet';
import DashboardMeals, { MacroValues, sourceLabels } from './dashboard-meals';

type Props = {
  profiles: Profile[];
  entries: Entry[];
  date: string;
  account: string | null;
  cloud: boolean;
  weights: { profile_id: string; date: string; weight: number }[];
  onAnalyze: (args: AnalysisRequest, signal: AbortSignal) => Promise<AnalysisResult>;
  openDiary: (person: string) => void;
  openWeights: (person: string) => void;
  goToToday: () => void;
};

export default function HouseholdDashboard(props: Props) {
  const { profiles, entries, date, openDiary, goToToday } = props;
  const people = householdDay(profiles, entries, date);
  const [coverageId, setCoverageId] = useState<string | null>(null);
  const selected = people.find(p => p.profile.id === coverageId);

  return (
    <div className="household-dashboard">
      <div className="household-pair">
        {people.map(person => <PersonSnapshot key={person.profile.id} person={person} openDiary={openDiary}/>)}
      </div>
      <div className="household-columns">
        <DashboardMeals people={people} date={date} openDiary={openDiary} goToToday={goToToday}/>
        <aside className="dashboard-side">
          <section className="daily-panel household-coverage" aria-labelledby="coverage-title">
            <div className="daily-heading">
              <h2 id="coverage-title">โซเดียมและน้ำตาล</h2>
              <img src="/illustrations/salad-bowl-animated.svg" width="300" height="230" alt=""/>
            </div>
            {people.map(({ profile, entries, missing }) => {
              const fields = [...new Set(missing.flatMap(meal => meal.fields))];
              return (
                <button key={profile.id} className="daily-row" onClick={() => setCoverageId(profile.id)}
                  aria-haspopup="dialog">
                  <Avatar ben={profile.id === 'ben'}/>
                  <span className="row-copy">
                    <b>{profile.name}</b>
                    {!entries.length ? <small>ยังไม่มีรายการ</small> : missing.length ? (
                      <small className="coverage-partial"><CircleAlert size={15}/>
                        ขาดข้อมูล{fields.length === 1 ? fields[0] : 'บางส่วน'} {missing.length} รายการ
                      </small>
                    ) : (
                      <small className="coverage-complete"><CircleCheck size={15}/>มีข้อมูลครบ {entries.length} รายการ</small>
                    )}
                  </span>
                  <ChevronRight size={17}/>
                </button>
              );
            })}
          </section>
          <div className="daily-panel dashboard-more">
            <AnalysisChooser people={people} date={date} account={props.account} cloud={props.cloud} onAnalyze={props.onAnalyze}/>
            <WeightSummary profiles={profiles} weights={props.weights} openWeights={props.openWeights}/>
          </div>
        </aside>
      </div>
      {selected && (
        <DashboardSheet title="โซเดียมและน้ำตาล" onDismiss={() => setCoverageId(null)}>
          <PersonCoverage person={selected} date={date}/>
          <button className="primary sheet-action" onClick={() => openDiary(selected.profile.id)}>
            ดูมื้อของ{selected.profile.name}
          </button>
        </DashboardSheet>
      )}
    </div>
  );
}

function PersonSnapshot({ person, openDiary }: { person: HouseholdPerson } & Pick<Props, 'openDiary'>) {
  const { profile, entries, totals, goal, macros } = person;
  const logged = entries.length > 0;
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
            <button className="person-meal-count" aria-label={`ดูบันทึกอาหารของ${profile.name} ${entries.length} รายการ`}
              onClick={() => openDiary(profile.id)}>
              {entries.length} รายการ <ChevronRight size={16}/>
            </button>
          </div>
          <div className="energy-values" role="img"
            aria-label={`${logged ? 'พลังงานที่บันทึก ' + n(totals.calories) : 'ยังไม่มีรายการ'} จากเป้าหมาย ${n(goal)} kcal`}>
            <strong>{logged ? n(totals.calories) : '—'}</strong><small>/ {n(goal)} kcal</small>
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

function PersonCoverage({ person, date }: { person: HouseholdPerson; date: string }) {
  const { profile, entries, coverage, sources, missing } = person;
  return (
    <div className="person-coverage">
      <p>{profile.name} · {new Date(date+'T12:00:00').toLocaleDateString('th-TH', {dateStyle:'medium'})} · {entries.length} รายการ</p>
      {coverage.map(field => {
        const limit = field.key === 'sodium_mg' ? 2000 : field.key === 'free_sugar_g' ? person.goal * .1 / 4 : null;
        const reached = limit !== null && field.value !== null && field.value >= limit;
        return (
          <div key={field.key} className="coverage-field">
            <div className="daily-heading">
              <b>{field.label}</b>
              <strong>{field.value === null ? '—' : `${n(field.value)} ${field.unit}`}</strong>
            </div>
            <small>
              {field.value !== null && !field.complete && 'ยอดเท่าที่ทราบ · '}
              {entries.length ? `มีข้อมูล ${field.known}/${field.count} รายการ` : 'ยังไม่มีรายการ'}
              {field.estimated > 0 && ` · ค่าประมาณ ${field.estimated} รายการ`}
            </small>
            <div className="daily-track" role="progressbar" aria-label={`ความครบของ${field.label}`}
              aria-valuemin={0} aria-valuemax={Math.max(1, field.count)} aria-valuenow={field.known}
              aria-valuetext={entries.length ? `${field.known} จาก ${field.count} รายการ` : 'ยังไม่มีรายการ'}>
              <span style={{width: `${field.count ? field.known / field.count * 100 : 0}%`}}/>
            </div>
            {reached && <small className="over-goal">ยอดที่ทราบแตะเกณฑ์วางแผน {n(limit)} {field.unit}
              {!field.complete && ' แม้ยังมีค่าที่ไม่ทราบ'}</small>}
          </div>
        );
      })}
      {missing.length > 0 && <details className="sheet-inset coverage-missing" open>
        <summary>รายการที่ยังขาดข้อมูล ({missing.length}) <ChevronDown size={16}/></summary>
        {missing.map(meal => <div key={meal.id}><b>{meal.name}</b><small>ไม่ทราบค่า{meal.fields.join(' · ')}</small></div>)}
      </details>}
      <h3>ที่มาของตัวเลข</h3>
      <p>{(Object.keys(sources) as (keyof typeof sources)[]).filter(key => sources[key] > 0)
        .map(key => `${sourceLabels[key]} ${sources[key]} รายการ`).join(' · ') || 'ยังไม่มีข้อมูล'}</p>
      <small>นับเฉพาะรายการที่บันทึกไว้ ความครบของข้อมูลไม่ได้ยืนยันความแม่นยำหรือว่าบันทึกครบทั้งวัน
        ค่าที่ไม่ทราบไม่นับเป็นศูนย์ น้ำตาลรวมกับน้ำตาลอิสระเป็นคนละค่า</small>
    </div>
  );
}

function WeightSummary({ profiles, weights, openWeights }: Pick<Props, 'profiles' | 'weights' | 'openWeights'>) {
  const [open, setOpen] = useState(false);
  const people = profiles.map(profile => {
    const latest = weights.reduce<Props['weights'][number] | undefined>((prev, item) =>
      item.profile_id === profile.id && (!prev || item.date > prev.date) ? item : prev, undefined);
    return { profile, weight: latest?.weight ?? profile.weight, date: latest?.date };
  });
  return <>
    <button className="daily-row" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <span className="daily-symbol"><BodyScaleIcon size={24}/></span>
      <span className="row-copy"><b>น้ำหนักและเป้าหมาย</b>
        <small>{people.map(({profile, weight}) => `${profile.name} ${n(weight)} kg`).join(' · ')}</small>
      </span>
      <ChevronRight size={17}/>
    </button>
    {open && <DashboardSheet title="น้ำหนักและเป้าหมาย" onDismiss={() => setOpen(false)}>
      {people.map(({ profile, weight, date }) => (
        <button className="daily-row" key={profile.id} onClick={() => openWeights(profile.id)}>
          <Avatar ben={profile.id === 'ben'}/>
          <span className="row-copy">
            <b>{profile.name} · {n(weight)} kg</b>
            <small>{date ? `ล่าสุด ${date}` : 'จากโปรไฟล์'}</small>
            <small>{goalOption(profile.goal).description} · {macroOption(profile.macro_plan).description}</small>
          </span>
          <ChevronRight size={17}/>
        </button>
      ))}
    </DashboardSheet>}
  </>;
}

function AnalysisChooser({ people, account, date, cloud, onAnalyze }: {
  people: HouseholdPerson[];
} & Pick<Props, 'account' | 'date' | 'cloud' | 'onAnalyze'>) {
  // Mount lazily, then keep both independent result caches until their inputs change.
  const [status, setStatus] = useState<'unused' | 'open' | 'closed'>('unused');
  const [selected, setSelected] = useState<string | null>(null);
  const person = people.find(p => p.profile.id === selected);
  const day = new Date(date+'T12:00:00').toLocaleDateString('th-TH', {dateStyle:'medium'});
  return <>
    <button className="daily-row" aria-haspopup="dialog" onClick={() => {
      setSelected(null);
      setStatus('open');
    }}>
      <span className="daily-symbol warm"><Sparkles size={24}/></span>
      <span className="row-copy"><b>วิเคราะห์มื้อด้วย AI</b><small>เลือกคนเพื่อดูข้อมูลที่จะส่ง</small></span>
      <ChevronRight size={17}/>
    </button>
    {status !== 'unused' && <DashboardSheet
      title={person ? `วิเคราะห์มื้อของ${person.profile.name} · ${day}` : 'วิเคราะห์มื้อด้วย AI'}
      open={status === 'open'} onDismiss={() => setStatus('closed')}>
      <div className="analysis-people" role="group" aria-label="เลือกโปรไฟล์สำหรับวิเคราะห์">
        {people.map(({ profile, entries }) => (
          <button key={profile.id} aria-pressed={profile.id === selected} onClick={() => setSelected(profile.id)}>
            <Avatar ben={profile.id === 'ben'}/>
            <span>{profile.name}<small>{entries.length} รายการ</small></span>
          </button>
        ))}
      </div>
      {people.map(({ profile, entries: meals, goal, macros }) => {
        const snapshot = JSON.stringify([account, profile.id, date, profile.name, profile.goal, profile.macro_plan,
          goal, macros, meals.map(e => [e.id,e.meal,e.name,e.calories,e.protein,e.carbs,e.fat,e.sodium_mg,
            e.total_sugar_g,e.free_sugar_g,e.nutrition_source])]);
        return (
          <div key={profile.id} hidden={profile.id !== selected}>
            <details className="analysis-preview">
              <summary>มื้อและเป้าหมาย · {n(goal)} kcal <ChevronDown size={16}/></summary>
              <MacroValues values={macros} name={profile.name}/>
              {meals.map(meal => <p key={meal.id}>{meal.name} · {n(meal.calories)} kcal</p>)}
              <small>รวมค่าโปรตีน คาร์บ ไขมัน โซเดียม น้ำตาล และที่มาของตัวเลขที่บันทึกไว้ในแต่ละรายการ</small>
            </details>
            <NutritionAnalysis key={snapshot} title={`มองภาพรวมของ${profile.name}`} name={profile.name}
              date={date} person={profile.id as 'new'|'ben'} mealCount={meals.length} cloud={cloud} onAnalyze={onAnalyze}/>
          </div>
        );
      })}
    </DashboardSheet>}
  </>;
}
