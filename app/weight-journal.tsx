'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { Check, ChevronRight, History, Plus } from 'lucide-react';
import { today, type Profile } from '../lib/data';
import { dateAt } from '../lib/overview';
import { latestWeight, weightHistory, type AddWeight, type Weight } from '../lib/weight-log';
import { BodyScaleIcon } from './section-icons';
import DashboardSheet from './dashboard-sheet';

type Props = {
  profile: Profile;
  weights: Weight[];
  day: string;
  setDay: (date: string) => void;
  addWeight: AddWeight;
};

const formatDate = (date: string, options: Intl.DateTimeFormatOptions = {dateStyle:'medium'}) =>
  dateAt(date).toLocaleDateString('th-TH', {...options, timeZone:'UTC'});
const kg = (value: number) => value.toLocaleString('th-TH', {maximumFractionDigits: 1});
const weekdays = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];

export default function WeightLog({profile, weights, day, setDay, addWeight}: Props) {
  const { records, week } = useMemo(() => weightHistory(weights, profile.id, day), [weights, profile.id, day]);
  const [sheet, setSheet] = useState<'add' | 'history' | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{day:string; text:string; failed?:boolean} | null>(null);
  const current = today();
  const selected = week.find(point => point.date === day)!;
  const latest = latestWeight(records, profile.id);
  const historical = !!latest && latest.date > day;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const value = Number(new FormData(event.currentTarget).get('weight'));
    setNotice(null);
    setSaving(true);
    try {
      const result = await addWeight(value);
      setSheet(previous => previous === 'add' ? null : previous);
      setNotice({day, text:result.synced
        ? `บันทึกและอัปเดตโปรไฟล์เป็น ${kg(value)} kg แล้ว`
        : `บันทึก ${kg(value)} kg ในประวัติแล้ว น้ำหนักโปรไฟล์คงเดิม`});
    } catch {
      setNotice({day, failed:true, text:'บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง'});
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="personal-page weight-page">
      <section className="personal-card weight-panel" aria-label={`น้ำหนักของ${profile.name}`}>
        <div className="weight-heading" aria-live="polite">
          {selected.average !== null ? <>
            <span>{selected.count > 1 ? `น้ำหนักเฉลี่ยจาก ${selected.count} ครั้ง` : 'น้ำหนักที่บันทึก'}</span>
            <div className="focus-value"><strong>{kg(selected.average)}</strong> <small>kg</small></div>
          </> : <span>ยังไม่ได้บันทึกน้ำหนัก</span>}
        </div>
        {week.some(point => point.count) ? (
          <WeekChart week={week} day={day} setDay={setDay}/>
        ) : (
          <div className="empty-scale"><BodyScaleIcon size={38}/></div>
        )}
        <button className={selected.count ? 'personal-link add-again' : 'primary'}
          aria-haspopup="dialog" disabled={saving} onClick={() => {setNotice(null);setSheet('add');}}>
          <Plus size={19}/>{saving ? 'กำลังบันทึก…' : selected.count ? 'บันทึกเพิ่ม' : 'บันทึกน้ำหนัก'}
        </button>
        {notice?.day === day && !sheet && <div role={notice.failed ? 'alert' : 'status'} className="weight-saved">
          {!notice.failed && <Check size={16}/>}{notice.text}
        </div>}
      </section>
      <button className="personal-card daily-row history-link" aria-haspopup="dialog" onClick={() => setSheet('history')}>
        <span className="daily-symbol"><History size={21}/></span>
        <span className="row-copy"><b>ประวัติการชั่ง</b></span>
        <ChevronRight size={17}/>
      </button>

      {sheet === 'add' && (
        <DashboardSheet title="บันทึกน้ำหนัก" onDismiss={() => setSheet(null)}>
          <p>{profile.name} · {formatDate(day)}</p>
          <form className="weight-form" onSubmit={submit}>
            <label htmlFor="weight-input">
              <span className="sr-only">น้ำหนักของ{profile.name} (kg)</span>
              <input id="weight-input" name="weight" type="number" inputMode="decimal" required min="1" max="500" step="0.1"
                placeholder={`เช่น ${profile.weight}`} disabled={saving} aria-describedby="weight-note"/>
              <span aria-hidden="true">kg</span>
            </label>
            <small id="weight-note">{historical
              ? 'มีรายการวันที่ใหม่กว่า ค่านี้จะเก็บในประวัติเท่านั้น'
              : 'ค่านี้จะอัปเดตน้ำหนักในโปรไฟล์และคำนวณเป้าหมายโภชนาการใหม่'}</small>
            {notice?.failed && <p role="alert">{notice.text}</p>}
            <button className="primary" disabled={saving}>{saving ? 'กำลังบันทึก…' : 'บันทึกน้ำหนัก'}</button>
          </form>
        </DashboardSheet>
      )}
      {sheet === 'history' && (
        <DashboardSheet title={`ประวัติการชั่งของ${profile.name}`} onDismiss={() => setSheet(null)}>
          <section className="weight-history">
            {records.length ? <>
              <p>กราฟแสดงค่าเฉลี่ยรายวัน ประวัติเก็บทุกครั้งที่ชั่ง</p>
              <ul>{records.map(item => (
                <li key={item.id}>
                  <button onClick={() => {setSheet(null);setDay(item.date);}} aria-pressed={item.date === day}>
                    <time dateTime={item.date}>
                      <b>{item.date === current ? 'วันนี้' : formatDate(item.date, {weekday:'long'})}</b>
                      <small>{formatDate(item.date)}</small>
                    </time>
                    <strong>{item.weight} <small>kg</small></strong>
                    <ChevronRight size={17}/>
                  </button>
                </li>
              ))}</ul>
            </> : <p>ยังไม่มีบันทึกน้ำหนัก</p>}
          </section>
        </DashboardSheet>
      )}
    </div>
  );
}

type Week = ReturnType<typeof weightHistory>['week'];

function WeekChart({ week, day, setDay }: { week: Week; day: string; setDay: Props['setDay'] }) {
  const values = week.flatMap(point => point.average === null ? [] : [point.average]);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const range = Math.max(high - low, 1);
  const middle = (high + low) / 2;
  const points = week.map((point, i) => ({
    ...point,
    x: i * 100 + 50,
    y: point.average === null ? null : 60 - (point.average - middle) / range * 90,
  }));

  return (
    <div className="chart-plot" role="group" aria-label="น้ำหนักเฉลี่ยรายวันในสัปดาห์">
      <svg viewBox="0 0 700 120" preserveAspectRatio="none" aria-hidden="true">
        {[15,60,105].map(y => <line key={y} x1="0" x2="700" y1={y} y2={y} className="chart-guide"/>)}
        {points.map(({ x, y, date }, i) => {
          const prev = points[i - 1];
          return y !== null && prev?.y != null &&
            <line key={date} x1={prev.x} x2={x} y1={prev.y} y2={y} className="chart-line"/>;
        })}
      </svg>
      {points.map(({date, y, average}, i) => (
        <button key={date} aria-pressed={date === day} onClick={() => setDay(date)}
          aria-label={`${formatDate(date)} ${average === null ? 'ไม่มีบันทึก' : kg(average) + ' kg'}`}>
          <span className="chart-column">
            {y !== null && <i className="chart-dot" style={{top: `${y / 120 * 100}%`}}/>}
          </span>
          <span>{weekdays[i]} {Number(date.slice(-2))}</span>
        </button>
      ))}
    </div>
  );
}
