'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, ChevronRight, Clock3, Dumbbell, PencilLine, Play, Sparkles } from 'lucide-react';
import { type Fitness } from '../../lib/training/profile';
import { type HistoryRow, summary } from '../../lib/training/history';
import { checkPlan, estimateMinutes, planPageSize, type SavedPlan } from '../../lib/training/plans';
import { datedPlans, trainingToday } from '../../lib/training/today';
import { exercise } from '../../lib/training/catalog';
import type { Scope } from '../../lib/training/storage';
import DashboardSheet from '../dashboard-sheet';
import { PlanSummary } from './plan-details';
import { Movement } from './movement';

type Props = {
  scope: Scope;
  day: string;
  plans: SavedPlan[];
  history: HistoryRow[];
  fitness: Fitness;
  active: boolean;
  busy: boolean;
  error: string;
  notice: string;
  hasMore: boolean;
  onHistory: () => void;
  onResume: () => void;
  onStart: (row: SavedPlan) => void;
  onEdit: (row?: SavedPlan) => void;
  onCreate: () => void;
  onMore: () => void;
};

function dateText(date: string) {
  return new Date(date + 'T12:00:00').toLocaleDateString('th-TH', { dateStyle: 'medium' });
}

function PlanFacts({ row }: { row: SavedPlan }) {
  const { items } = row.data;
  return (
    <div className="plan-facts">
      <span>{items.length} ท่า</span>
      <span>{items.reduce((n, item) => n + item.sets, 0)} เซ็ต</span>
      <span>
        <Clock3 size={15} /> ประมาณ {estimateMinutes(items)} นาที
      </span>
    </div>
  );
}

function startIssue(row: SavedPlan, fitness: Fitness) {
  try {
    checkPlan(row.data, fitness);
    return '';
  } catch (error) {
    return (error as Error).message;
  }
}

export default function PlanHome({
  day,
  scope,
  plans,
  history,
  fitness,
  active,
  busy,
  notice,
  error,
  hasMore,
  onResume,
  onHistory,
  onCreate,
  onStart,
  onEdit,
  onMore,
}: Props) {
  const [selected, select] = useState<SavedPlan | null>(null);
  const [expanded, expand] = useState(false);
  const [extra, setExtra] = useState<SavedPlan[]>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [reload, retry] = useState(0);
  const needsCheck = plans.length >= planPageSize;
  useEffect(() => {
    let stale = false;
    setExtra(undefined);
    setLoadFailed(false);
    if (needsCheck) {
      datedPlans(scope, day)
        .then((rows) => {
          if (!stale) setExtra(rows);
        })
        .catch(() => {
          if (!stale) setLoadFailed(true);
        });
    }
    return () => {
      stale = true;
    };
  }, [scope.owner, scope.person, day, needsCheck, reload]);

  const { featured, finished, completed, others } = trainingToday(day, plans, history, extra);
  const last = completed[0];
  const checking = needsCheck && !extra && !loadFailed;
  const empty = !active && !featured && !last;
  const saved = active && featured ? [featured, ...others] : others;
  const visiblePlans = expanded ? saved : saved.slice(0, 3);
  const manual = (
    <button
      className={empty && !scope.db ? 'primary' : 'textbutton'}
      disabled={busy}
      onClick={() => onEdit()}
    >
      <PencilLine size={17} />
      จัดแผนเอง
    </button>
  );
  const ai = (
    <button className={empty && scope.db ? 'primary' : 'textbutton'} disabled={busy} onClick={onCreate}>
      <Sparkles size={17} />
      ให้ AI จัดแผน
    </button>
  );

  function begin(row: SavedPlan) {
    select(null);
    onStart(row);
  }

  function action(row: SavedPlan) {
    const problem = row.approved ? startIssue(row, fitness) : '';
    if (active)
      return (
        <button className="primary" onClick={onResume}>
          กลับไปฝึกต่อ
        </button>
      );
    if (!row.approved || problem)
      return (
        <>
          {problem && <p role="alert">{problem}</p>}
          <button className="primary" disabled={busy} onClick={() => onEdit(row)}>
            <PencilLine size={17} />
            {row.approved ? 'ทำสำเนาและแก้ไข' : 'แก้ไขร่าง'}
          </button>
        </>
      );
    return (
      <button className="primary" disabled={busy} onClick={() => begin(row)}>
        <Play size={17} fill="currentColor" />{' '}
        {busy ? 'กำลังเปิด…' : finished.has(row.id) ? 'เริ่มฝึกอีกครั้ง' : 'เริ่มฝึก'}
      </button>
    );
  }

  return (
    <div className="training-home">
      <section className="panel today-workout">
        {active ? (
          <>
            <div className="workout-symbol">
              <Dumbbell size={29} />
            </div>
            <h2>มีการฝึกที่ยังไม่จบ</h2>
            <button className="primary" onClick={onResume}>
              <Play size={17} />
              กลับไปฝึกต่อ
            </button>
          </>
        ) : checking && !featured?.approved ? (
          <p role="status">กำลังตรวจแผนวันนี้…</p>
        ) : featured ? (
          <>
            <div className="workout-title">
              <div>
                <small>
                  {featured.approved ? 'วันนี้' : 'ฉบับร่างวันนี้'} · {dateText(day)}
                  {featured.data.origin === 'ai' && ' · AI'}
                </small>
                <h2>{featured.data.title}</h2>
              </div>
              <span className="workout-symbol">
                <Dumbbell size={28} />
              </span>
            </div>
            <PlanFacts row={featured} />
            <div className="start-workout">{action(featured)}</div>
            <div className="today-moves">
              {featured.data.items.slice(0, 3).map((item, i) => {
                const move = exercise(item.options[0].exercise);
                return (
                  <div key={i}>
                    <Movement item={move} />
                    <div>
                      <b>{move.name}</b>
                      <small>{move.primary}</small>
                    </div>
                    <span>
                      {item.sets} × {item.reps}
                    </span>
                  </div>
                );
              })}
            </div>
            <button
              className="textbutton view-workout"
              aria-haspopup="dialog"
              onClick={() => select(featured)}
            >
              {featured.data.items.length > 3
                ? `ดูทั้งหมด ${featured.data.items.length} ท่า`
                : 'รายละเอียดแผน'}{' '}
              <ChevronRight size={16} />
            </button>
          </>
        ) : last ? (
          <>
            <div className="workout-symbol success">
              <CheckCircle2 size={30} />
            </div>
            <h2>จบการฝึกวันนี้แล้ว</h2>
            <p>
              {last.plan.data.title} · {summary(last.data).count} เซ็ต
            </p>
            <button className="primary" onClick={onHistory}>
              ดูผลการฝึก <ChevronRight size={17} />
            </button>
          </>
        ) : (
          <>
            <div className="workout-symbol">
              <Dumbbell size={30} />
            </div>
            <h2>{loadFailed ? 'ยังตรวจแผนวันนี้ไม่ได้' : 'วันนี้ยังไม่มีแผนฝึก'}</h2>
            <p>
              ค่าที่ตั้งไว้ · {fitness.split} · {fitness.minutes} นาที
            </p>
            {scope.db ? ai : manual}
            {scope.db ? manual : ai}
          </>
        )}
        {loadFailed && (
          <button className="textbutton" onClick={() => retry(reload + 1)}>
            ลองโหลดแผนวันนี้อีกครั้ง
          </button>
        )}
        {notice && <small role="status">{notice}</small>}
        {error && <p role="alert">{error}</p>}
      </section>
      {!empty && (
        <div className="create-workout">
          {ai}
          {manual}
        </div>
      )}
      {(saved.length > 0 || hasMore) && (
        <section className="panel saved-workouts">
          <h2>แผนที่บันทึกไว้</h2>
          {visiblePlans.map((row) => (
            <button
              className="daily-row"
              key={row.id}
              disabled={busy}
              aria-haspopup="dialog"
              onClick={() => select(row)}
            >
              <span className="row-copy">
                <b>{row.data.title}</b>
                <small>
                  {row.data.date === day ? 'วันนี้' : dateText(row.data.date)} · {row.data.items.length}{' '}
                  ท่า{row.data.origin === 'ai' && ' · AI'}
                </small>
              </span>
              <small className={row.approved ? '' : 'draft'}>
                {finished.has(row.id) ? 'ฝึกแล้ววันนี้' : row.approved ? 'ยืนยันแล้ว' : 'ฉบับร่าง'}
              </small>
              <ChevronRight size={17} />
            </button>
          ))}
          {!expanded && saved.length > 3 ? (
            <button className="textbutton" onClick={() => expand(true)}>
              ดูแผนทั้งหมด
            </button>
          ) : (
            hasMore && (
              <button className="textbutton" disabled={busy} onClick={onMore}>
                ดูแผนก่อนหน้า
              </button>
            )
          )}
        </section>
      )}
      {selected && (
        <DashboardSheet title={selected.data.title} onDismiss={() => select(null)}>
          <p>
            {dateText(selected.data.date)} · {selected.data.split} ·{' '}
            {selected.approved ? 'ยืนยันแล้ว' : 'ฉบับร่าง'}
          </p>
          <PlanFacts row={selected} />
          <PlanSummary plan={selected.data} />
          <div className="train-stack plan-sheet-actions">
            {action(selected)}
            {(active || (selected.approved && !startIssue(selected, fitness))) && (
              <button className="secondary" disabled={busy} onClick={() => onEdit(selected)}>
                <PencilLine size={16} />
                {selected.approved ? 'ทำสำเนาและแก้ไข' : 'แก้ไขร่าง'}
              </button>
            )}
          </div>
        </DashboardSheet>
      )}
    </div>
  );
}
