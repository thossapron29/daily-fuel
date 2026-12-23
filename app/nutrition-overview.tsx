'use client';

import { useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Egg, Flame } from 'lucide-react';
import { today, type Entry, type Profile } from '../lib/data';
import { householdDay } from '../lib/household-dashboard';
import { dailyTotals, dateAt, monthDates, periodSummary, shiftDays, shiftMonth, weekDates, type DayTotal } from '../lib/overview';
import DashboardSheet from './dashboard-sheet';
import PersonSnapshot from './person-snapshot';

const number = new Intl.NumberFormat('th-TH', {maximumFractionDigits: 1});
const format = (value: number | null) => value === null ? '—' : number.format(value);
const dateLabel = (date: string, options: Intl.DateTimeFormatOptions) =>
  dateAt(date).toLocaleDateString('th-TH', {...options, timeZone:'UTC'});
const weekdays = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];

function Rings({total, goal, proteinGoal}: {total?: DayTotal; goal: number; proteinGoal: number}) {
  const progress = (value: number, target: number) => `${Math.min(100, value / Math.max(1, target) * 100)} 100`;
  return (
    <svg className="overview-rings" viewBox="0 0 60 60" aria-hidden="true">
      <circle className="ring-track" cx="30" cy="30" r="25"/>
      <circle className="ring-track inner" cx="30" cy="30" r="16"/>
      {total && total.calories > 0 && <circle className="ring-energy" cx="30" cy="30" r="25"
        pathLength="100" strokeDasharray={progress(total.calories, goal)}/>}
      {total && total.protein > 0 && <circle className="ring-protein" cx="30" cy="30" r="16"
        pathLength="100" strokeDasharray={progress(total.protein, proteinGoal)}/>}
      {total && total.calories > goal && <circle className="ring-over-dot" cx="55" cy="30" r="5"/>}
      {total && total.calories === 0 && total.protein === 0 && <circle className="ring-zero" cx="30" cy="30" r="4"/>}
    </svg>
  );
}

type Props = {
  entries: Entry[];
  profile: Profile;
  day: string;
  setDay: (day: string) => void;
  openDay: () => void;
};

export default function NutritionOverview({entries, profile, day, setDay, openDay}: Props) {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [metric, setMetric] = useState<'calories' | 'protein'>('calories');
  const [sheet, setSheet] = useState<'metric' | 'calendar' | 'day' | null>(null);
  const totals = useMemo(() => dailyTotals(entries, profile.id), [entries, profile.id]);
  const weekly = period === 'week';
  const dates = weekly ? weekDates(day) : monthDates(day);
  const summary = periodSummary(dates, totals);
  const [selected] = householdDay([profile], entries, day);
  const {goal, macros: {protein: proteinGoal}} = selected;
  const current = today();
  const first = dateAt(dates[0]);
  const offset = (first.getUTCDay() + 6) % 7;
  const crossesYear = first.getUTCFullYear() !== dateAt(dates.at(-1)!).getUTCFullYear();
  const range = weekly
    ? `${dateLabel(dates[0], {day:'numeric', month:'short', year:crossesYear ? 'numeric' : undefined})} – ${dateLabel(dates[6], {day:'numeric',month:'short',year:'numeric'})}`
    : dateLabel(day, {month:'long', year:'numeric'});
  const move = (amount: number) => setDay(weekly ? shiftDays(day, amount * 7) : shiftMonth(day, amount));
  const periodName = weekly ? 'สัปดาห์' : 'เดือน';

  function dayDescription(date: string, value?: DayTotal) {
    const label = dateLabel(date, {dateStyle:'full'});
    if (!value) return `${label} ไม่มีข้อมูลที่บันทึก`;
    return `${label} บันทึก ${value.count} รายการ พลังงาน ${format(value.calories)} จาก ${format(goal)} กิโลแคลอรี โปรตีน ${format(value.protein)} จาก ${format(proteinGoal)} กรัม${value.calories > goal ? ' พลังงานสูงกว่าเป้าหมาย' : ''}`;
  }

  const energy = metric === 'calories';
  const unit = energy ? 'kcal' : 'g';
  const target = energy ? goal : proteinGoal;
  const max = Math.max(target * 1.2, ...dates.map(date => totals.get(date)?.[metric] ?? 0));
  const active = totals.get(day);
  const title = energy ? 'พลังงานเฉลี่ย' : 'โปรตีนเฉลี่ย';

  const calendar = <>
    <div className="overview-calendar">
      <div className="overview-weekdays" aria-hidden="true">
        {weekdays.map(label => <span key={label}>{label}</span>)}
      </div>
      <div className="overview-days">
        {dates.map((date, i) => {
          const total = totals.get(date);
          return (
            <button key={date} className="overview-date" data-logged={!!total || undefined}
              style={i === 0 ? {gridColumnStart:offset + 1} : undefined}
              onClick={() => {setDay(date); setSheet(null);}} aria-label={dayDescription(date, total)}
              aria-pressed={date === day} aria-current={date === current ? 'date' : undefined}>
              <Rings total={total} goal={goal} proteinGoal={proteinGoal}/>
              <span>{dateAt(date).getUTCDate()}</span>
            </button>
          );
        })}
      </div>
    </div>
    <div className="overview-legend">
      <span>พลังงาน</span><span>โปรตีน</span><span>ไม่มีบันทึก</span><span>พลังงานเกินเป้า</span>
    </div>
    <p className="personal-note">วงแสดงยอดที่บันทึกเทียบกับเป้าหมายปัจจุบัน วงไม่เต็มอาจเกิดจากบันทึกยังไม่ครบ</p>
  </>;

  return (
    <div className="personal-page overview-page">
      <div className="overview-title">
        <h1>สถิติ</h1>
        <div className="overview-segment" role="group" aria-label="ช่วงเวลาสรุป">
          <button aria-pressed={weekly} onClick={() => setPeriod('week')}>สัปดาห์</button>
          <button aria-pressed={!weekly} onClick={() => setPeriod('month')}>เดือน</button>
        </div>
      </div>
      <section className="personal-card overview-main" aria-label={`สถิติราย${periodName}ของ${profile.name}`}>
        <div className="overview-period">
          <button className="icon-button" aria-label={`${periodName}ก่อนหน้า`} onClick={() => move(-1)}>
            <ChevronLeft size={19}/>
          </button>
          <h2 aria-live="polite">{range}</h2>
          <button className="icon-button" aria-label={`${periodName}ถัดไป`} onClick={() => move(1)}>
            <ChevronRight size={19}/>
          </button>
        </div>

        <div className="overview-summary">
          <button aria-haspopup="dialog" onClick={() => setSheet('metric')}>{title}<ChevronDown size={16}/></button>
          <div className="focus-value" aria-live="polite">
            <strong>{format(summary[metric])}</strong> <small>{unit} / วัน</small>
          </div>
          <small>{summary.days ? `เฉลี่ยจาก ${summary.days} วันที่มีบันทึก` : `ยังไม่มีบันทึกใน${periodName}นี้`}</small>
        </div>
        {weekly ? (
          <div className="weekly-bars" role="group" aria-label={title}>
            {dates.map((date, i) => {
              const total = totals.get(date);
              const value = total?.[metric];
              return (
                <button key={date} className="bar-day" aria-label={dayDescription(date, total)}
                  aria-pressed={date === day} aria-current={date === current ? 'date' : undefined}
                  data-logged={!!total || undefined} onClick={() => setDay(date)}>
                  <span className="bar-track">
                    <span style={{height: `${(value ?? 0) / max * 100}%`}}/>
                  </span>
                  <span>{weekdays[i]}</span>
                </button>
              );
            })}
            <span className="bar-target" style={{top: `${(1 - target / max) * 100}%`}}>
              <span>เป้า {format(target)} {unit}</span>
            </span>
          </div>
        ) : calendar}
        <div className="overview-selected">
          <button className="selected-info" onClick={() => setSheet('day')} aria-haspopup="dialog">
            <b>{dateLabel(day, {dateStyle:'medium'})} <ChevronRight size={14}/></b>
            <small>{active ? `${format(active[metric])} ${unit} · ${active.count} รายการ` : 'ยังไม่มีรายการ'}</small>
          </button>
          <button className="personal-link" aria-label="ดูมื้ออาหารวันที่เลือก" onClick={openDay}>
            ดูมื้ออาหาร <ChevronRight size={17}/>
          </button>
        </div>
      </section>
      {weekly && <button className="calendar-link personal-link" aria-haspopup="dialog" onClick={() => setSheet('calendar')}>
        <CalendarDays size={18}/> ดูปฏิทินพลังงานและโปรตีน
      </button>}

      {sheet === 'metric' && (
        <DashboardSheet title="สถิติที่ต้องการดู" onDismiss={() => setSheet(null)}>
          <p>เฉลี่ยเฉพาะ {summary.days} จาก {dates.length} วัน อาจบันทึกไม่ครบทุกมื้อ</p>
          {(['calories','protein'] as const).map(key => (
            <button key={key} className="daily-row" aria-pressed={metric === key}
              onClick={() => { setMetric(key); setSheet(null); }}>
              <span className={`daily-symbol${key === 'protein' ? ' warm' : ''}`}>
                {key === 'calories' ? <Flame size={22}/> : <Egg size={22}/>}
              </span>
              <span className="row-copy"><b>{key === 'calories' ? 'พลังงานเฉลี่ย' : 'โปรตีนเฉลี่ย'}</b>
                <small>{format(summary[key])} {key === 'calories' ? 'kcal' : 'g'} / วัน</small>
              </span>
              {metric === key && <Check size={19}/>}
            </button>
          ))}
        </DashboardSheet>
      )}
      {sheet === 'calendar' && (
        <DashboardSheet title={range} onDismiss={() => setSheet(null)}>{calendar}</DashboardSheet>
      )}
      {sheet === 'day' && (
        <DashboardSheet title={dateLabel(day, {dateStyle:'long'})} onDismiss={() => setSheet(null)}>
          <PersonSnapshot person={selected}/>
          <button className="primary sheet-action" onClick={openDay}>ดูมื้อของ{profile.name}<ArrowRight size={17}/></button>
        </DashboardSheet>
      )}
    </div>
  );
}
