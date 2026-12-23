'use client';

import { useState } from 'react';
import { ArrowUpRight, ChevronRight, ChevronDown } from 'lucide-react';
import { type Entry, type Profile } from '../lib/data';
import { householdDay } from '../lib/household-dashboard';
import { nutritionNumber as n } from '../lib/nutrition-insights';
import { MealArt, meals, mealOrder, MealDetails } from './dashboard-meals';
import { PersonAnalysis, PersonCoverage, type AnalysisProps } from './household-dashboard';
import DashboardSheet from './dashboard-sheet';
import PersonSnapshot from './person-snapshot';

type Props = { entries: Entry[]; profile: Profile; chatUrl: string } & AnalysisProps;

export default function FoodDiary({ entries, profile, date:day, chatUrl, account, cloud, onAnalyze }: Props) {
  const [mealId, setMealId] = useState<string | null>(null);
  const [totalsOpen, setTotalsOpen] = useState(false);
  const [person] = householdDay([profile], entries, day);
  const items = [...person.entries].sort((a, b) => mealOrder(a) - mealOrder(b));
  const selected = items.find(item => item.id === mealId);
  return (
    <div className="personal-page food-page">
      <section className="personal-card diary-panel" aria-labelledby="journal-title">
        <h2 id="journal-title" className="sr-only">มื้อของ{profile.name}</h2>
        {items.length ? <>
          {items.map(entry => (
            <button key={entry.id} className="daily-row diary-item" aria-haspopup="dialog" onClick={() => setMealId(entry.id)}>
              <MealArt entry={entry}/>
              <span className="row-copy"><b>{entry.name}</b><small>{meals[entry.meal] || entry.meal}</small></span>
              <strong>{n(entry.calories)} <small>kcal</small></strong>
              <ChevronRight size={17}/>
            </button>
          ))}
          <div className="daily-heading diary-total">
            <span><small>รวม</small> <b>{n(person.totals.calories)}</b> <small>kcal</small></span>
            <button className="personal-link" aria-haspopup="dialog" onClick={() => setTotalsOpen(true)}>
              สารอาหารทั้งวัน <ChevronRight size={17}/>
            </button>
          </div>
        </> : (
          <div className="journal-empty">
            <img src="/illustrations/salad-bowl-animated.svg" width="160" height="123" alt=""/>
            <h3>ยังไม่มีมื้อในวันที่เลือก</h3>
            <p>ส่งมื้ออาหารใน ChatGPT แล้วเปิดลิงก์ยืนยันเพื่อให้มื้อแสดงที่นี่</p>
          </div>
        )}
      </section>
      <a className="dashboard-chat" href={chatUrl}>บันทึกผ่าน ChatGPT <ArrowUpRight size={18}/></a>
      {selected && (
        <DashboardSheet title={selected.name} onDismiss={() => setMealId(null)}>
          <MealDetails meal={selected} name={profile.name}/>
        </DashboardSheet>
      )}
      {totalsOpen && (
        <DashboardSheet title="สารอาหารทั้งวัน" onDismiss={() => setTotalsOpen(false)}>
          <PersonSnapshot person={person}/>
          <h3>โซเดียมและน้ำตาล</h3>
          <PersonCoverage person={person} date={day}/>
          <details className="diary-analysis">
            <summary>ดูข้อมูลก่อนวิเคราะห์ด้วย AI <ChevronDown size={16}/></summary>
            <PersonAnalysis person={person} date={day} account={account} cloud={cloud} onAnalyze={onAnalyze}/>
          </details>
        </DashboardSheet>
      )}
    </div>
  );
}
