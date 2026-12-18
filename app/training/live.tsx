import { useEffect, useState } from 'react';
import {
  Check,
  Plus,
  Timer,
  ArrowRightLeft,
  Flag,
  ArrowRight,
  HeartPulse,
  SkipForward,
} from 'lucide-react';
import { allowed, exercise, conventions } from '../../lib/training/catalog';
import { type Scope, scopeKey } from '../../lib/training/storage';
import type { Fitness } from '../../lib/training/profile';
import { option, type Option } from '../../lib/training/plans';
import {
  clockText,
  addMove,
  swap,
  setDraft,
  markSet,
  type Workout,
  type Block,
  type SetLog,
} from '../../lib/training/session';
import { workoutWriter, type Resume, type SyncState } from '../../lib/training/session-store';
import { Movement } from './movement';
import { pendingStore } from '../../lib/training/outbox';
import { finishSession, previous, type HistoryRow } from '../../lib/training/history';
import { Completion, localTime } from './history';
import { PickExercise, targets, kgLabel } from './planner';

function Clock({ started, until, stop }: { started: string; until: number | null; stop: () => void }) {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const tick = () => set(Date.now());
    const id = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const left = until ? Math.ceil((until - Math.max(now, Date.now())) / 1000) : 0;
  return (
    <div className="train-line train-clock">
      <b>
        <Timer size={18} /> {clockText((now - Date.parse(started)) / 1000)}
      </b>
      {left > 0 ? (
        <button onClick={stop}>พัก {clockText(left)} · ข้าม</button>
      ) : (
        <span>{until ? 'ครบเวลาพัก' : 'กำลังฝึก'}</span>
      )}
    </div>
  );
}
const states = {
  saved: 'บันทึกแล้ว',
  writing: 'กำลังบันทึก…',
  waiting: 'รอซิงก์ · เก็บไว้บนเครื่องแล้ว',
  failed: 'บันทึกไม่ได้ อย่าเพิ่งปิดหน้านี้',
  conflict: 'ข้อมูลหรือข้อจำกัดเปลี่ยนไป ระบบหยุดซิงก์เพื่อป้องกันการเขียนทับ',
};
export default function Live({
  scope,
  initial,
  fitness,
  name,
  history,
  onComplete,
}: {
  history: HistoryRow[];
  onComplete: () => void;
  scope: Scope;
  initial: Resume;
  fitness: Fitness;
  name: string;
}) {
  const [review, showReview] = useState(false);
  const [session, set] = useState(initial.session);
  const [status, notify] = useState<SyncState>(initial.pending ? 'waiting' : 'saved');
  const [writer] = useState(() => workoutWriter(scope, initial, notify));
  const w = session.data;
  const [index, select] = useState(() =>
    Math.max(
      0,
      w.blocks.findIndex((b) => b.state === 'open' && b.sets.some((s) => !s.done)),
    ),
  );
  const [error, fail] = useState('');
  const [skipping, skip] = useState(false);
  const b = w.blocks[index];
  const x = exercise(b.actual.exercise);
  const last = previous(history, b.actual);
  useEffect(() => {
    if (session.ended_at && status === 'saved') onComplete();
  }, [session.ended_at, status, onComplete]);
  const active = b.state === 'open';
  const doneCount = b.sets.filter((row) => row.done).length;
  const complete = active && doneCount === b.sets.length;
  const canReviewHere = complete && index === w.blocks.length - 1;
  const locked = status === 'conflict' || !!session.ended_at;
  const count = w.blocks.reduce((n, z) => n + z.sets.filter((s) => s.done).length, 0);
  useEffect(() => {
    const retry = () => void writer.flush();
    const warn = (e: BeforeUnloadEvent) => {
      if (writer.dirty()) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    retry();
    const id = setInterval(retry, 12000);
    window.addEventListener('online', retry);
    window.addEventListener('beforeunload', warn);
    return () => {
      clearInterval(id);
      window.removeEventListener('online', retry);
      window.removeEventListener('beforeunload', warn);
      retry();
    };
  }, [writer]);
  function change(data: Workout) {
    if (locked) return;
    const next = { ...session, change_id: crypto.randomUUID(), data };
    fail('');
    set(next);
    writer.change(next);
  }
  function go(i: number) {
    select(i);
    skip(false);
    fail('');
    window.scrollTo(0, 0);
  }
  function update(values: Partial<Block>) {
    change({ ...w, blocks: w.blocks.map((z, i) => (index === i ? { ...z, ...values } : z)) });
  }
  function attempt(fn: () => void) {
    try {
      fn();
    } catch (e) {
      fail((e as Error).message);
    }
  }
  function replace(o: Option) {
    attempt(() => {
      change(swap(w, index, o, fitness));
      go(index + 1);
    });
  }
  function reviewWorkout() {
    fail('');
    showReview(true);
    window.scrollTo(0, 0);
  }
  function field(row: SetLog, key: 'kg' | 'reps' | 'other' | 'rpe', label: string) {
    return (
      <input
        aria-label={label + ' เซ็ต ' + (b.sets.indexOf(row) + 1)}
        type="number"
        inputMode={key === 'kg' ? 'decimal' : 'numeric'}
        min={key === 'rpe' ? 1 : 0}
        max={key === 'rpe' ? 10 : undefined}
        step={key === 'kg' ? 'any' : 1}
        value={row[key]}
        disabled={!active || row.done}
        placeholder={key === 'rpe' && active && !row.done ? '1–10' : '–'}
        onChange={(e) =>
          update({ sets: b.sets.map((y) => (row === y ? { ...y, [key]: e.target.value } : y)) })
        }
      />
    );
  }
  return (
    <div className="train-grid train-live">
      <div className="panel train-stack">
        <div className="train-line">
          <b>
            {name} · {count} เซ็ต
          </b>
          <small role="status">{states[status]}</small>
        </div>
        {(status === 'waiting' || status === 'failed') && (
          <button className="secondary" onClick={writer.retry}>
            ลองซิงก์อีกครั้ง
          </button>
        )}
        {status === 'conflict' && (
          <button
            className="secondary"
            onClick={async () => {
              if (confirm('ทิ้งการแก้ไขที่ยังไม่ซิงก์บนเครื่องนี้ แล้วใช้ข้อมูลเซิร์ฟเวอร์?')) {
                if (scope.db) await pendingStore.clear(scopeKey(scope));
                window.location.reload();
              }
            }}
          >
            โหลดข้อมูลล่าสุด
          </button>
        )}
        {session.ended_at ? (
          <p>จบการฝึกแล้ว รอส่งข้อมูลเพื่อเพิ่มในประวัติ</p>
        ) : review && !locked ? (
          <>
            {error && <p role="alert">{error}</p>}
            <Completion
              session={session}
              onChange={change}
              back={() => showReview(false)}
              finish={(f, end) =>
                attempt(() => {
                  const finished = finishSession(session, f, end);
                  set(finished);
                  writer.change(finished);
                })
              }
            />
          </>
        ) : (
          <>
            <Clock
              started={session.started_at}
              until={w.restUntil}
              stop={() => change({ ...w, restUntil: null })}
            />
            <fieldset className="train-stack" disabled={locked}>
              <div>
                <div className="train-line exercise-progress">
                  <span>
                    ท่า {index + 1} จาก {w.blocks.length}
                  </span>
                  {active && (
                    <span aria-live="polite">
                      {complete ? 'ครบแล้ว' : 'ทำแล้ว'} {doneCount}/{b.sets.length} เซ็ต
                    </span>
                  )}
                </div>
                <div className="train-demo">
                  <Movement item={x} />
                  <div>
                    <h2>{x.name}</h2>
                    <p>{x.instruction}</p>
                  </div>
                </div>
              </div>
              <div className="train-hint">
                <b>
                  {b.slot === null
                    ? 'เป้าหมาย'
                    : b.actual.exercise === b.target.options[0]?.exercise
                      ? 'แผน'
                      : 'แผนเดิม'}{' '}
                  · {targets(b.target)}
                </b>
                <p>
                  {b.actual.kg !== null ? 'เริ่มที่ ' + b.actual.kg + ' ' : ''}
                  {conventions[x.convention]}
                  {b.actual.station ? ' · ' + b.actual.station : ''}
                </p>
                {b.target.note &&
                  b.target.note !== exercise(b.target.options[0].exercise).instruction && (
                    <p>{b.target.note}</p>
                  )}
                {last ? (
                  <details>
                    <summary>ครั้งก่อน · {localTime(last.date)}</summary>
                    {last.sets.map((set, i) => (
                      <p key={i}>{set}</p>
                    ))}
                  </details>
                ) : (
                  <small>
                    {!b.actual.station && ['machine', 'cable', 'plate'].includes(x.gear)
                      ? 'ระบุเครื่องในแผนเพื่อเทียบครั้งก่อน'
                      : 'ยังไม่มีข้อมูลเทียบในประวัติที่โหลด'}
                  </small>
                )}
              </div>
              {!allowed(x, fitness) && (
                <p role="alert">งดท่านี้ตามโปรไฟล์ล่าสุด เลือกเปลี่ยนหรือข้ามท่า</p>
              )}
              {!active && <p>{b.state === 'swapped' ? 'เปลี่ยนท่าแล้ว' : 'ข้ามแล้ว · ' + b.reason}</p>}
              <div
                className={
                  'train-sets' + (x.unilateral ? ' single' : '') + (x.gear === 'body' ? ' body' : '')
                }
              >
                <div>
                  <span>เซ็ต</span>
                  {x.gear !== 'body' && <span>กก.</span>}
                  <span>{x.unilateral ? 'ซ้าย' : 'ครั้ง'}</span>
                  {x.unilateral && <span>ขวา</span>}
                  <span>RPE</span>
                  <span>เสร็จ</span>
                </div>
                {b.sets.map((row, i) => (
                  <div key={row.id} className={row.done ? 'done' : ''}>
                    <b>{i + 1}</b>
                    {x.gear !== 'body' && field(row, 'kg', 'กิโลกรัม')}
                    {field(row, 'reps', x.unilateral ? 'ซ้าย' : 'ครั้ง')}
                    {x.unilateral && field(row, 'other', 'ขวา')}
                    {field(row, 'rpe', 'RPE')}
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={row.done}
                      aria-label={'จบเซ็ต ' + (i + 1)}
                      disabled={!active}
                      onClick={() => attempt(() => change(markSet(w, index, i, fitness, Date.now())))}
                    >
                      <span aria-hidden="true">{row.done && <Check size={20} strokeWidth={3} />}</span>
                    </button>
                  </div>
                ))}
              </div>
              {error && <p role="alert">{error}</p>}
              {active && <small className="rpe-note">RPE คือความหนักที่รู้สึก 1–10 เว้นว่างได้</small>}
              {active && (
                <>
                  <div className="train-line">
                    <button
                      className="textbutton"
                      disabled={b.sets.length >= 50}
                      onClick={() => update({ sets: [...b.sets, setDraft(b.actual, b.target.reps)] })}
                    >
                      <Plus size={15} />
                      เพิ่มเซ็ต
                    </button>
                    {index < w.blocks.length - 1 && (
                      <button className="primary" onClick={() => go(index + 1)}>
                        ท่าถัดไป <ArrowRight size={16} />
                      </button>
                    )}
                    {canReviewHere && (
                      <button className="primary" onClick={reviewWorkout}>
                        <Flag size={16} /> จบการฝึก
                      </button>
                    )}
                  </div>
                  {!complete && (
                    <details className="exercise-action" key={b.id}>
                      <summary>
                        <ArrowRightLeft size={15} /> เปลี่ยนท่า / เครื่องไม่ว่าง
                      </summary>
                      <div className="train-stack">
                        <small>เก็บเซ็ตที่จบแล้วไว้กับท่าเดิม</small>
                        {b.target.options
                          .filter((o) => o.exercise !== x.id && allowed(exercise(o.exercise), fitness))
                          .map((o) => (
                            <button className="secondary" key={o.exercise} onClick={() => replace(o)}>
                              {exercise(o.exercise).name} · {kgLabel(o)}
                            </button>
                          ))}
                        <PickExercise
                          profile={fitness}
                          label="เปลี่ยนเป็นท่าอื่น"
                          skip={[x.id]}
                          onPick={(id) => replace(option(id))}
                        />
                      </div>
                    </details>
                  )}
                  <details className="exercise-action" key={'pain' + b.id}>
                    <summary>
                      <HeartPulse size={17} /> รายงานอาการเจ็บ {b.severity && ' · ' + b.severity + '/10'}
                    </summary>
                    <div className="train-fields">
                      <label>
                        ตำแหน่ง
                        <input
                          maxLength={100}
                          value={b.pain}
                          onChange={(e) => update({ pain: e.target.value })}
                        />
                      </label>
                      <label>
                        ระดับ 0–10
                        <select
                          value={b.severity}
                          onChange={(e) => update({ severity: e.target.value })}
                        >
                          <option value="">ไม่ระบุ</option>
                          {Array.from({ length: 11 }, (_, i) => (
                            <option key={i}>{i}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </details>
                  {!complete &&
                    (skipping ? (
                      <div className="train-stack">
                        <label>
                          เหตุผลที่ข้าม
                          <input
                            maxLength={200}
                            value={b.reason}
                            onChange={(e) => update({ reason: e.target.value })}
                          />
                        </label>
                        <div className="train-choices">
                          <button
                            onClick={() => {
                              update({ state: 'skipped' });
                              go(Math.min(index + 1, w.blocks.length - 1));
                            }}
                          >
                            ยืนยันข้ามท่า
                          </button>
                          <button onClick={() => skip(false)}>ยกเลิก</button>
                        </div>
                      </div>
                    ) : (
                      <button className="textbutton" onClick={() => skip(true)}>
                        <SkipForward size={16} /> ข้ามเซ็ตที่เหลือของท่านี้
                      </button>
                    ))}
                </>
              )}
            </fieldset>
            {!locked && !canReviewHere && (
              <button className="primary" onClick={reviewWorkout}>
                <Flag size={16} /> จบการฝึก
              </button>
            )}
          </>
        )}
      </div>
      <div className="panel train-stack train-side">
        <h2>การฝึกครั้งนี้</h2>
        {w.blocks.map((z, i) => (
          <button
            className="train-step"
            aria-current={i === index ? 'step' : undefined}
            key={z.id}
            disabled={review || locked}
            onClick={() => go(i)}
          >
            <b>
              {i + 1} · {exercise(z.actual.exercise).name}
            </b>
            <span>
              {z.state === 'skipped'
                ? 'ข้าม'
                : z.state === 'swapped'
                  ? 'เปลี่ยนแล้ว'
                  : z.sets.filter((r) => r.done).length + '/' + z.sets.length}
            </span>
          </button>
        ))}
        {!review && !locked && (
          <PickExercise
            label="เพิ่มท่าระหว่างฝึก"
            profile={fitness}
            onPick={(id) =>
              attempt(() => {
                change(addMove(w, id, fitness));
                go(w.blocks.length);
              })
            }
          />
        )}
      </div>
    </div>
  );
}
