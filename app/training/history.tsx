import { useState } from 'react';
import { ImportedHistory } from './imported-history';
import DashboardSheet from '../dashboard-sheet';
import { Check, ChevronRight, History as HistoryIcon } from 'lucide-react';
import { exercise } from '../../lib/training/catalog';
import { clockText, type Session, type Workout } from '../../lib/training/session';
import {
  type Feedback,
  type HistoryRow,
  emptyFeedback,
  historyPage,
  pageSize,
  summary,
  setText,
} from '../../lib/training/history';
import type { Scope } from '../../lib/training/storage';
import { PlanSummary } from './plan-details';

export function localTime(iso: string) {
  return new Date(iso).toLocaleString('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Bangkok',
  });
}
function Stats({ work, compact = false }: { work: Workout; compact?: boolean }) {
  const { count, moves, volume, bodyReps } = summary(work);
  return (
    <div className={compact ? 'train-stats compact-stats' : 'train-stats'}>
      <div>
        <b>{moves}</b>
        <small>ท่าที่ทำ</small>
      </div>
      <div>
        <b>{count}</b>
        <small>เซ็ตที่จบ</small>
      </div>
      {(!compact || volume > 0 || !bodyReps) && (
        <div>
          <b>{volume.toLocaleString('th-TH')}</b>
          <small>กก.·ครั้ง</small>
        </div>
      )}
      {(!compact || (bodyReps > 0 && !volume)) && (
        <div>
          <b>{bodyReps}</b>
          <small>ครั้งที่ใช้น้ำหนักตัว</small>
        </div>
      )}
    </div>
  );
}
function Actual({ work }: { work: Workout }) {
  return (
    <ol className="train-list">
      {work.blocks.map((b) => (
        <li key={b.id}>
          <b>
            {exercise(b.actual.exercise).name} {b.actual.station}
          </b>
          {b.state !== 'open' && (
            <small>
              {b.state === 'swapped' ? 'สลับท่าแล้ว' : 'ข้ามเซ็ตที่ยังไม่จบ'} {b.reason}
            </small>
          )}
          {b.sets
            .filter((r) => r.done)
            .map((r) => (
              <p key={r.id}>{setText(b, r)}</p>
            ))}
          {(b.pain || b.severity) && (
            <small>
              อาการเจ็บ {b.pain} {b.severity && b.severity + '/10'}
            </small>
          )}
        </li>
      ))}
    </ol>
  );
}
const scores = [
  ['rpe', 'ความหนัก (RPE)'],
  ['energy', 'พลังงาน'],
  ['fatigue', 'ความล้า'],
  ['severity', 'ระดับความเจ็บ'],
] as const;
function duration(s: Session, end: number) {
  return clockText((end - Date.parse(s.started_at)) / 1000);
}
export function Completion({
  session,
  onChange,
  finish,
  back,
}: {
  session: Session;
  onChange: (w: Workout) => void;
  finish: (f: Feedback, end: number) => void;
  back: () => void;
}) {
  const [end] = useState(Date.now);
  const w = session.data;
  const f = w.feedback ?? emptyFeedback;
  function update(patch: Partial<Feedback>) {
    onChange({ ...w, feedback: { ...f, ...patch } });
  }
  const missing = w.blocks.reduce((n, b) => n + b.sets.filter((r) => !r.done).length, 0);
  return (
    <div className="train-stack">
      <div>
        <span className="train-caption">ตรวจผลก่อนบันทึก</span>
        <h2>สรุปการฝึก · {duration(session, end)}</h2>
      </div>
      <Stats work={w} />
      <small>
        รวมเฉพาะเซ็ตที่เช็กแล้ว ใช้น้ำหนักภายนอก × จำนวนครั้ง เครื่องใส่แผ่นนับเฉพาะแผ่นสองข้าง
      </small>
      {missing > 0 && <p>อีก {missing} เซ็ตที่ยังไม่เช็กจะไม่นับในผลฝึก</p>}
      <details>
        <summary>ตรวจเซ็ตที่ทำจริง</summary>
        <Actual work={w} />
      </details>
      <div className="train-fields">
        {scores.map(([key, label]) => (
          <label key={key}>
            {label}
            <select value={f[key]} onChange={(e) => update({ [key]: e.target.value })}>
              <option value="">ไม่ระบุ</option>
              {Array.from({ length: 11 }, (_, i) => i)
                .slice(key === 'rpe' ? 1 : 0)
                .map((n) => (
                  <option value={n} key={n}>
                    {n} / 10
                  </option>
                ))}
            </select>
          </label>
        ))}
      </div>
      <label>
        ตำแหน่งที่เจ็บ
        <input value={f.pain} maxLength={150} onChange={(e) => update({ pain: e.target.value })} />
      </label>
      <label>
        บันทึกหลังฝึก
        <textarea value={f.notes} maxLength={1500} onChange={(e) => update({ notes: e.target.value })} />
      </label>
      <button className="primary" onClick={() => finish(f, end)}>
        <Check size={18} />
        ยืนยันจบการฝึก
      </button>
      <button className="secondary" onClick={back}>
        กลับไปฝึกต่อ
      </button>
    </div>
  );
}
function RecordDetails({ row }: { row: HistoryRow }) {
  const f = row.data.feedback ?? emptyFeedback;
  return (
    <div className="result-detail">
      <p>
        {localTime(row.started_at)} · {duration(row, Date.parse(row.ended_at!))} รวมเวลาพัก
      </p>
      <Stats work={row.data} />
      <h3>ทำจริง</h3>
      <Actual work={row.data} />
      {scores.map(
        ([key, label]) =>
          f[key] && (
            <p key={key}>
              {label} {f[key]}/10
            </p>
          ),
      )}
      {f.pain && <p>ตำแหน่งที่เจ็บ · {f.pain}</p>}
      {f.notes && <p>{f.notes}</p>}
      <h3>ตามแผน · {row.plan.data.date}</h3>
      <PlanSummary plan={row.plan.data} />
    </div>
  );
}

function PastWorkouts({ rows }: { rows: HistoryRow[] }) {
  const [selected, select] = useState<HistoryRow | null>(null);
  const [recent, ...past] = rows;
  if (!recent)
    return (
      <section className="panel history-empty">
        <span className="workout-symbol">
          <HistoryIcon size={25} />
        </span>
        <h2>ยังไม่มีผลฝึกในแอป</h2>
        <p>เมื่อยืนยันจบการฝึก ผลของคุณจะอยู่ที่นี่</p>
      </section>
    );
  return (
    <>
      <section className="panel latest-session">
        <small>ฝึกล่าสุด · {localTime(recent.started_at)}</small>
        <h2>{recent.plan.data.title}</h2>
        <p>เวลาฝึก {duration(recent, Date.parse(recent.ended_at!))} รวมเวลาพัก</p>
        <Stats work={recent.data} compact />
        <button className="textbutton" aria-haspopup="dialog" onClick={() => select(recent)}>
          ผลจริงและแผนที่ยืนยัน <ChevronRight size={16} />
        </button>
      </section>
      {past.length > 0 && (
        <section className="panel session-archive">
          <h2>ครั้งก่อนหน้า</h2>
          {past.map((row) => (
            <button
              className="daily-row"
              aria-haspopup="dialog"
              key={row.id}
              onClick={() => select(row)}
            >
              <span className="row-copy">
                <b>{row.plan.data.title}</b>
                <small>{localTime(row.started_at)}</small>
              </span>
              <small>{summary(row.data).count} เซ็ต</small>
              <ChevronRight size={17} />
            </button>
          ))}
        </section>
      )}
      {selected && (
        <DashboardSheet title={selected.plan.data.title} onDismiss={() => select(null)}>
          <RecordDetails row={selected} />
        </DashboardSheet>
      )}
    </>
  );
}

export function History({
  rows,
  scope,
  update,
}: {
  rows: HistoryRow[];
  scope: Scope;
  update: (rows: HistoryRow[]) => void;
}) {
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  const [exhaustedAt, setExhaustedAt] = useState<number>();
  const more = rows.length > 0 && rows.length % pageSize === 0 && rows.length !== exhaustedAt;
  return (
    <div className="train-single train-stack history-view">
      <PastWorkouts rows={rows} />
      {error && <p role="alert">{error}</p>}
      {more && (
        <button
          className="secondary"
          disabled={busy}
          onClick={async () => {
            wait(true);
            fail('');
            try {
              const extra = await historyPage(scope, rows.length);
              if (extra.length < pageSize) setExhaustedAt(rows.length + extra.length);
              update([...rows, ...extra]);
            } catch (e) {
              fail((e as Error).message);
            } finally {
              wait(false);
            }
          }}
        >
          ดูประวัติเพิ่ม
        </button>
      )}
      <ImportedHistory key={scope.person} scope={scope} compact={rows.length > 0} />
    </div>
  );
}
