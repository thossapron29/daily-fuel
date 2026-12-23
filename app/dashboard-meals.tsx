'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { today, type Entry } from '../lib/data';
import type { HouseholdPerson } from '../lib/household-dashboard';
import { extraNutrientFields, known, nutritionNumber as n } from '../lib/nutrition-insights';
import DashboardSheet from './dashboard-sheet';

export const meals: Record<string, string> = { Breakfast: 'มื้อเช้า', Lunch: 'มื้อกลางวัน', Dinner: 'มื้อเย็น', Snack: 'ของว่าง' };
const order = Object.keys(meals);
export const mealOrder = (entry: Entry) => order.indexOf(entry.meal);
export const sourceLabels = { label: 'จากฉลาก', estimate: 'ประมาณจาก ChatGPT', provided: 'ตัวเลขที่ให้มา', manual: 'กรอกเอง' };
export const source = (entry: Entry) => sourceLabels[entry.nutrition_source === 'chatgpt_estimate' ? 'estimate' : entry.nutrition_source || 'manual'];
const nutrients = { protein: 'โปรตีน', carbs: 'คาร์บ', fat: 'ไขมัน' };
type Macros = Pick<Entry, keyof typeof nutrients>;

export function MacroValues({ values, targets, name }: { values: Macros | null; targets?: Macros; name: string }) {
  return (
    <div className="person-macros">
      {(Object.keys(nutrients) as (keyof Macros)[]).map(key => {
        const target = targets?.[key];
        const value = values?.[key];
        return (
          <div key={key} className={`person-macro ${key}`}>
            <span>{nutrients[key]}</span>
            {target != null && <div role="progressbar" className="daily-track" aria-label={`${name} · ${nutrients[key]}`}
              aria-valuemin={0} aria-valuemax={Math.max(target, value ?? 0)} aria-valuenow={value}
              aria-valuetext={value == null ? 'ยังไม่มีรายการที่บันทึก' : `${n(value)} จาก ${n(target)} g`}>
              <span style={{width: `${Math.min(100, (value ?? 0) / Math.max(1, target) * 100)}%`}}/>
            </div>}
            <div>
              <b className={value != null && target != null && value > target ? 'over-goal' : undefined}>
                {value == null ? '—' : n(value)}
              </b>
              <small>{target != null && ` / ${n(target)}`} g</small>
            </div>
          </div>
        );
      })}
    </div>
  );
}

type Props = {
  people: HouseholdPerson[];
  date: string;
  openDiary: (person: string) => void;
  goToToday: () => void;
};

export default function DashboardMeals({ people, date, openDiary, goToToday }: Props) {
  const [filter, setFilter] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const filters = [{id: null, name: 'ทั้งคู่'}, ...people.map(p => p.profile)];
  const items = people.filter(p => !filter || p.profile.id === filter)
    .flatMap(p => p.entries.map(meal => ({ meal, profile: p.profile, key: `${p.profile.id}:${meal.id}` })))
    .sort((a, b) => mealOrder(a.meal) - mealOrder(b.meal));
  const selected = items.find(item => item.key === selectedKey);

  return (
    <section className="daily-panel household-journal" aria-labelledby="meals-title">
      <div className="daily-heading">
        <h2 id="meals-title">มื้ออาหาร</h2>
        <div role="group" aria-label="กรองมื้ออาหาร" className="meal-filters">
          {filters.map(({ id, name }) => (
            <button key={id ?? 'both'} aria-pressed={id === filter} title={name} onClick={() => setFilter(id)}>
              <span>{name}</span>
            </button>
          ))}
        </div>
      </div>
      {items.map(({ meal, profile, key }) => (
        <button key={key} className="daily-row meal-row" aria-haspopup="dialog" onClick={() => setSelectedKey(key)}>
          <MealArt entry={meal}/>
          <span className="row-copy">
            <b>{meal.name}</b>
            <small>{!filter && `${profile.name} · `}{meals[meal.meal] || meal.meal}{filter && ` · ${source(meal)}`}</small>
          </span>
          <strong>{n(meal.calories)} <small>kcal</small></strong>
          <ChevronRight size={17}/>
        </button>
      ))}
      {!items.length && <div className="journal-empty">
        <img src="/illustrations/kitchen-kindness.svg" alt="" width="160" height="111"/>
        <h3>ยังไม่มีมื้อที่บันทึก</h3>
        <p>{filter ? people.find(p => p.profile.id === filter)?.profile.name : 'ทั้งสองคน'} · {new Date(date+'T12:00:00').toLocaleDateString('th-TH', {dateStyle:'medium'})}</p>
        {date !== today() ? <button className="textbutton" onClick={goToToday}>กลับมาวันนี้</button>
          : <p>บันทึกผ่าน ChatGPT แล้วเปิดลิงก์ยืนยันมื้ออาหาร</p>}
      </div>}
      {selected && <DashboardSheet title={selected.meal.name} onDismiss={() => setSelectedKey(null)}>
        <MealDetails meal={selected.meal} name={selected.profile.name}/>
        <button className="primary sheet-action" onClick={() => openDiary(selected.profile.id)}>
          ดูมื้อทั้งหมดของ{selected.profile.name}
        </button>
      </DashboardSheet>}
    </section>
  );
}

export function MealDetails({ meal, name }: { meal: Entry; name: string }) {
  return <>
    <div className="meal-summary">
      <MealArt entry={meal}/>
      <div>
        <small>{name} · {meals[meal.meal] || meal.meal} · {new Date(meal.date+'T12:00:00').toLocaleDateString('th-TH', {dateStyle:'medium'})}</small>
        <strong>{n(meal.calories)} <small>kcal</small></strong>
      </div>
    </div>
    <div className="sheet-inset"><MacroValues values={meal} name={name}/></div>
    <h3>โซเดียมและน้ำตาล</h3>
    {extraNutrientFields.map(({ key, label, unit }) => {
      const value = meal[key];
      return <div className="daily-heading meal-field" key={key}>
        <span>{label}</span><b>{known(value) ? `${n(value)} ${unit}` : 'ไม่ทราบ'}</b>
      </div>;
    })}
    <small>ที่มา · <span>{source(meal)}</span>
      {meal.portion_amount ? ` · ${n(meal.portion_amount)} ${meal.portion_unit === 'grams' ? 'g' : 'เสิร์ฟ'}` : ''}
    </small>
    {!!meal.ingredient_items?.length && (
      <details className="entry-ingredients" open>
        <summary>วัตถุดิบ ({meal.ingredient_items.length}) <ChevronDown size={16}/></summary>
        <ul>
          {meal.ingredient_items.map(item => (
            <li key={item.id}>
              <span>{item.food.name} <small>{{raw:'ดิบ', cooked:'สุก', as_sold:'ตามฉลาก / พร้อมใช้'}[item.food.state]}</small></span>
              <b>{item.grams} {item.unit || 'g'}</b>
            </li>
          ))}
        </ul>
      </details>
    )}
  </>;
}

// Category illustrations are decorative. Meal names and values always come from entries.
export function MealArt({ entry }: { entry: Entry }) {
  const type = /สมูท|ปั่น|กาแฟ|smoothie|coffee/i.test(entry.name) ? 'Drink'
    : /ข้าวต้ม|โจ๊ก|ซุป|soup|congee/i.test(entry.name) ? 'Dinner'
    : Object.hasOwn(meals, entry.meal) ? entry.meal : 'Lunch';
  return <span className={`meal-art art-${type}`} aria-hidden="true">
    <svg viewBox="0 0 48 48">
      {type === 'Breakfast' && <g transform="rotate(-12 24 24)">
        <path d="M10 21C1 14 10 6 24 6s23 8 14 15v15q0 4-4 4H14q-4 0-4-4Z" fill="#dc8b40"/>
        <path d="M13 20C5 13 14 9 24 9s19 4 11 11v16H13Z" fill="#ffcb70"/>
        <path d="M15 23c-4-9 6-12 11-8 11-2 12 11 6 14q-2 6-11 3c-6 0-8-5-6-9" fill="white"/>
        <circle cx="24" cy="23" r="6" fill="#ffaf19"/>
        <path d="M21 22q1-2 3-2" stroke="#ffe696" strokeWidth="2.4" strokeLinecap="round"/>
      </g>}
      {type === 'Lunch' && <>
        <path d="M10 25c-3-16 30-21 28 0" fill="#fff"/>
        <path d="m30 21 9-15m-4 15 9-13" stroke="#8a5e35" strokeLinecap="round" strokeWidth="2.2"/>
        <path d="M8 26c-4-6 1-12 7-9-1-6 11-6 10 0 6-4 10 2 10 8Z" fill="#73a362"/>
        <ellipse cx="31" cy="19" rx="7.5" ry="6" fill="white" transform="rotate(-25 31 19)"/>
        <circle cx="31" cy="19" r="3.8" fill="#ffb930"/>
        <circle cx="15" cy="23" r="5" fill="#ea7951"/>
        <path fill="#436bc5" d="M5 23h38c-1 9-8 16-19 16S7 33 5 23Z"/>
        <path d="M18 39h12" stroke="#29488f" strokeWidth="3" strokeLinecap="round"/>
        <path d="M12 28q2 4 7 5" stroke="#d8e8ff" strokeWidth="2.2" strokeLinecap="round" fill="none"/>
      </>}
      {type === 'Dinner' && <>
        <path d="M4 24q20 31 40 0" fill="#d68539"/>
        <path d="M5 22q0 16 19 16t19-16" fill="#cb793e"/>
        <ellipse cx="24" cy="22" rx="19" ry="10" fill="#ffe7b8" stroke="#fafafe" strokeWidth="3"/>
        <path d="m29 19 11-13" stroke="#818daf" strokeWidth="3.5" strokeLinecap="round"/>
        <circle cx="18" cy="22" r="7" fill="white"/>
        <circle cx="18" cy="21" r="4" fill="#f9b52d"/>
        <path d="m25 17 4 1m2 7 4-2m-9 4 2-3m-17-5-1 2" stroke="#64975f" strokeWidth="3"/>
      </>}
      {type === 'Drink' && <>
        <path d="m24 22 6-16 8-2" fill="none" stroke="#6477b3" strokeWidth="3" strokeLinecap="round"/>
        <path d="M11 18h26l-3 21q0 3-3 3H17q-3 0-3-3Z" fill="#ffc659"/>
        <path d="M11 17Q11 8 24 9t13 8" fill="#fff5c7"/>
        <rect x="8" y="16" width="32" height="5" rx="2" fill="white"/>
        <path stroke="#ffebae" strokeWidth="3.2" d="M17 24l1.5 12" strokeLinecap="round"/>
      </>}
      {type === 'Snack' && <>
        <path fill="#68945e" d="M22 17Q8 16 9 6q9-1 13 11m2-2q0-10 12-12-1 13-12 12"/>
        <circle cx="20" cy="16" r="6" fill="#df6860"/>
        <circle cx="27" cy="17" r="5.5" fill="#566cb2"/>
        <circle cx="16" cy="18" r="4" fill="#f9986b"/>
        <path d="M9 19h30l-4 18q-1 3-4 3H17q-3 0-4-3Z" fill="white"/>
        <path d="M10 22h28l-3 13H13Z" fill="#7c9adc"/>
        <rect x="7" y="17" width="34" height="5" rx="2" fill="#edf5ff"/>
        <path d="M19 28q3-5 5-1 4-4 5 1 0 3-5 5-5-2-5-5" fill="white"/>
      </>}
    </svg>
  </span>;
}
