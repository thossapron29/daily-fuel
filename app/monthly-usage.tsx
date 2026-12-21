import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Utensils,
  RefreshCw,
  ReceiptText,
  Sparkles,
} from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  currentMonth,
  monthOffset,
  monthlyBudget,
  money,
  total,
  usageSummary,
  type UsageRow,
} from '../lib/usage-month';

const features = {
  training: { label: 'สร้างแผนฝึก', icon: Dumbbell },
  nutrition: { label: 'วิเคราะห์อาหาร', icon: Utensils },
};
const count = (n: number) => n.toLocaleString('en-US');
const displayCost = (s: ReturnType<typeof total>) =>
  s.calls && s.calls === s.missing ? '—' : money(s.nanos);
const monthLabel = (month: string) =>
  new Date(month + '-01T12:00:00Z').toLocaleDateString('th-TH-u-ca-gregory', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

function Breakdown({ rows }: { rows: UsageRow[] }) {
  const sum = usageSummary(rows);
  const unknown = sum.calls > 0 && sum.calls === sum.missing;
  const percentage = sum.percent > 0 && sum.percent < 0.01 ? '< 0.01' : Number(sum.percent.toFixed(2));
  return (
    <>
      <div className="usage-overview">
        <section className="usage-total">
          <div className="usage-line">
            <h2>ค่าใช้จ่ายโดยประมาณ</h2>
            <Sparkles size={22} aria-hidden />
          </div>
          <div className="usage-amount">
            <strong>{displayCost(sum)}</strong> USD
          </div>
          <div className="usage-line">
            <span>งบเดือนละ ${monthlyBudget}</span>
            {!unknown && <b>{percentage}%</b>}
          </div>
          <div className="usage-track" aria-hidden>
            <i style={{ width: Math.min(100, sum.percent) + '%' }} />
          </div>
          <div className="usage-line">
            <span>
              {unknown
                ? 'ยังคำนวณยอดไม่ได้'
                : (sum.balance < 0 ? 'เกินงบ ' : 'เหลือตามงบ ') + money(Math.abs(sum.balance))}
            </span>
            <span>{count(sum.calls)} คำขอ</span>
          </div>
        </section>
        <section className="usage-features panel">
          <h2>แยกตามฟีเจอร์</h2>
          {(['training', 'nutrition'] as const).map((feature) => {
            const { label, icon: Icon } = features[feature];
            const entries = rows.filter((x) => x.feature === feature);
            const charges = total(entries);
            const names = [...new Set(entries.map((x) => x.model))];
            return (
              <div key={feature} className={'usage-feature ' + feature}>
                <div className="usage-icon">
                  <Icon size={21} aria-hidden />
                </div>
                <div>
                  <h3>{label}</h3>
                  <small>{names.join(' · ') || 'ยังไม่มีรายการ'}</small>
                </div>
                <div>
                  <b>{displayCost(charges)}</b>
                  <small>{count(charges.calls)} ครั้ง</small>
                </div>
              </div>
            );
          })}
        </section>
      </div>
      {sum.missing > 0 && (
        <p className="usage-note" role="status">
          ยังไม่รวม {count(sum.missing)} คำขอที่ไม่มีข้อมูลเพียงพอสำหรับคำนวณราคา เช่น คำขอที่หมดเวลา
        </p>
      )}
      {sum.days.length === 0 ? (
        <div className="panel usage-status">
          <ReceiptText size={30} aria-hidden />
          <h2>ยังไม่มีรายการในเดือนนี้</h2>
          <p>แสดงเฉพาะคำขอที่ส่งจากแอปในเดือนที่เลือก</p>
        </div>
      ) : (
        <section className="panel usage-days">
          <div className="usage-line">
            <h2>ยอดรายวัน</h2>
            <small>
              {count(sum.input)} โทเคนเข้า · {count(sum.output)} โทเคนออก
            </small>
          </div>
          <div className="usage-legend">
            <span>แผนฝึก</span><span>อาหาร</span>
          </div>
          {sum.days.map((day) => (
            <details key={day.day}>
              <summary>
                <span>
                  {new Date(day.day + 'T12:00:00Z').toLocaleDateString('th-TH', {
                    day: 'numeric',
                    month: 'short',
                    timeZone: 'UTC',
                  })}
                  <small>{count(day.calls)} ครั้ง</small>
                </span>
                <span className="usage-track" aria-hidden>
                  <i style={{ width: (day.training / sum.peak) * 100 + '%' }} />
                  <i style={{ width: ((day.nanos - day.training) / sum.peak) * 100 + '%' }} />
                </span>
                <b>{displayCost(day)}</b>
                <ChevronRight size={16} aria-hidden />
              </summary>
              {day.items.map((row) => (
                <div className="usage-item" key={row.feature + row.model}>
                  <div>
                    <strong>
                      {features[row.feature].label} · {count(row.calls)} ครั้ง
                    </strong>
                    <small>{row.model}</small>
                    <small>
                      เข้า {count(row.input_tokens)} · ออก {count(row.output_tokens)} โทเคน
                    </small>
                    {!!row.unpriced && <small>ไม่รวม {count(row.unpriced)} คำขอที่ยังไม่มีราคา</small>}
                  </div>
                  <b>{displayCost(total([row]))}</b>
                </div>
              ))}
            </details>
          ))}
        </section>
      )}
    </>
  );
}

function MonthData({ db, month }: { db: SupabaseClient; month: string }) {
  const [rows, setRows] = useState<UsageRow[]>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    let disposed = false;
    async function read() {
      try {
        const { data, error } = await db.rpc('ai_usage_month', { p_month: month + '-01' });
        if (error || !Array.isArray(data)) throw Error();
        if (!disposed) setRows(data);
      } catch {
        if (!disposed) fail(true);
      }
    }
    void read();
    return () => {
      disposed = true;
    };
  }, [db, month]);
  if (failed)
    return (
      <p role="alert" className="panel usage-status">
        โหลดค่าใช้จ่ายไม่ได้ กรุณาตรวจการเชื่อมต่อแล้วกดรีเฟรช
      </p>
    );
  if (!rows)
    return (
      <p role="status" className="panel usage-status">
        กำลังโหลดยอดรายเดือน…
      </p>
    );
  return <Breakdown rows={rows} />;
}

export default function AiUsage({ db, onBack }: { db: SupabaseClient | null; onBack: () => void }) {
  const latest = currentMonth();
  const [month, choose] = useState(latest);
  const [revision, refresh] = useState(0);
  return (
    <div className="usage-page">
      <div className="usage-controls">
        <button type="button" className="usage-back" onClick={onBack}>
          <ArrowLeft size={18} /> ตั้งค่า
        </button>
        <div className="usage-picker">
          <button
            type="button"
            aria-label="เดือนก่อนหน้า"
            onClick={() => choose(monthOffset(month, -1))}
          >
            <ChevronLeft size={20} />
          </button>
          <b aria-live="polite">{monthLabel(month)}</b>
          <button
            type="button"
            aria-label="เดือนถัดไป"
            disabled={month >= latest}
            onClick={() => choose(monthOffset(month, 1))}
          >
            <ChevronRight size={20} />
          </button>
        </div>
        <button type="button" aria-label="รีเฟรชยอดใช้งาน" onClick={() => refresh(revision + 1)}>
          <RefreshCw size={18} />
        </button>
      </div>
      <p className="usage-context">รวมทั้งสองโปรไฟล์ · รอบเดือนตามเวลาไทย</p>
      {db ? (
        <MonthData db={db} key={month + ':' + revision} month={month} />
      ) : (
        <p className="panel usage-status">เข้าสู่ระบบ Daily Fuel เพื่อดูยอดการใช้งาน AI</p>
      )}
      <p className="usage-caption">
        คำนวณจากโทเคนที่ Daily Fuel บันทึกตั้งแต่เปิดใช้ระบบนี้ เฉพาะการเรียก API ในแอป
        ยอดจริงและเครดิตคงเหลือตรวจสอบได้ที่{' '}
        <a href="https://platform.openai.com/usage" rel="noreferrer" target="_blank">
          OpenAI Usage
        </a>
      </p>
    </div>
  );
}
