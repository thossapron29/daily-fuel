import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Sparkles,
  Trash2,
  CalendarDays,
  Play,
  PencilLine,
} from 'lucide-react';
import AiPlanner from './ai-planner';
import type { PlanResult } from '../../lib/training/generation';
import { splits, exercise, conventions, type Split, type Limits } from '../../lib/training/catalog';
import {
  choices,
  planItem,
  option,
  checkPlan,
  savePlan,
  listPlans,
  planPageSize,
  type Option,
  type Plan,
  type PlanItem,
  type SavedPlan,
} from '../../lib/training/plans';
import type { FitnessVersion } from '../../lib/training/profile';
import type { Scope } from '../../lib/training/storage';
const dateInBangkok = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(new Date());
export function kgLabel(o: Option) {
  const unit = conventions[exercise(o.exercise).convention];
  const load =
    exercise(o.exercise).gear === 'body'
      ? unit
      : o.kg === null
        ? 'ระบุน้ำหนักเมื่อฝึก (' + unit + ')'
        : o.kg + ' ' + unit;
  return [o.station, load].filter(Boolean).join(' · ');
}
export function targets(i: PlanItem) {
  return (
    i.sets +
    ' เซ็ต × ' +
    i.reps +
    ' ครั้ง' +
    (i.rpe ? ' · RPE ' + i.rpe : '') +
    ' · พัก ' +
    i.rest +
    ' วิ'
  );
}
export function PickExercise({
  profile,
  onPick,
  skip = [],
  label = 'เพิ่มท่า',
}: {
  profile: Limits;
  onPick: (id: string) => void;
  skip?: string[];
  label?: string;
}) {
  const items = choices(profile).filter((x) => !skip.includes(x.id));
  return (
    <label>
      {label}
      <select
        value=""
        onChange={(e) => {
          if (e.target.value) onPick(e.target.value);
        }}
      >
        <option value="">{items.length ? 'เลือกจากคลังท่า' : 'ไม่มีท่าตามข้อจำกัด'}</option>
        {items.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name} · {x.primary}
          </option>
        ))}
      </select>
    </label>
  );
}
function ItemEditor({
  item,
  profile,
  update,
}: {
  item: PlanItem;
  profile: Limits;
  update: (i: PlanItem) => void;
}) {
  const patch = (v: Partial<PlanItem>) => update({ ...item, ...v });
  const change = (index: number, value: Partial<Option>) =>
    patch({ options: item.options.map((x, i) => (i === index ? { ...x, ...value } : x)) });
  const fields = [
    ['sets', 'เซ็ต', 1, 30],
    ['reps', 'ครั้ง', 1, 1000],
    ['rest', 'พัก (วิ)', 0, 3600],
    ['rpe', 'RPE', 1, 10],
  ] as const;
  function editor(o: Option, index: number) {
    const x = exercise(o.exercise);
    return (
      <div className="train-stack train-option" key={x.id}>
        <div className="train-line">
          <b>
            {index ? 'สำรอง ' + index : 'ท่าหลัก'} · {x.name}
          </b>
          {index > 0 && (
            <button
              type="button"
              className="textbutton"
              onClick={() => patch({ options: item.options.filter((_, i) => i !== index) })}
            >
              เอาออก
            </button>
          )}
        </div>
        <div className="train-fields">
          {x.gear !== 'body' ? (
            <label>
              {conventions[x.convention]}
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                max={2000}
                value={o.kg ?? ''}
                placeholder="ระบุภายหลัง"
                onChange={(e) =>
                  change(index, { kg: e.target.value === '' ? null : e.target.valueAsNumber })
                }
              />
            </label>
          ) : (
            <p>น้ำหนักตัว</p>
          )}
          <label>
            เครื่อง / ยิม
            <input
              maxLength={80}
              value={o.station}
              placeholder="เช่น A1"
              onChange={(e) => change(index, { station: e.target.value })}
            />
          </label>
        </div>
      </div>
    );
  }
  return (
    <div className="train-stack">
      {editor(item.options[0], 0)}
      <div className="train-params">
        {fields.map(([key, label, min, max]) => (
          <label key={key}>
            {label}
            <input
              type="number"
              inputMode="numeric"
              placeholder={key === 'rpe' ? '1–10' : ''}
              min={min}
              max={max}
              value={item[key] ?? ''}
              onChange={(e) => patch({ [key]: e.target.value === '' ? null : e.target.valueAsNumber })}
            />
          </label>
        ))}
      </div>
      <details>
        <summary>ท่าสำรอง ({item.options.length - 1}/2)</summary>
        <div className="train-stack">
          {item.options.slice(1).map((o, i) => editor(o, i + 1))}
          {item.options.length < 3 && (
            <PickExercise
              label="เพิ่มท่าสำรอง"
              profile={profile}
              skip={item.options.map((x) => x.exercise)}
              onPick={(id) => patch({ options: [...item.options, option(id)] })}
            />
          )}
        </div>
      </details>
      <label>
        ข้อควรระวัง / หมายเหตุ
        <input value={item.note} maxLength={500} onChange={(e) => patch({ note: e.target.value })} />
      </label>
    </div>
  );
}
export function PlanSummary({ plan, evidence }: { plan: Plan; evidence?: PlanResult['evidence'] }) {
  return (
    <ol className="train-list">
      {plan.items.map((item, i) => (
        <li key={i}>
          <strong>{exercise(item.options[0].exercise).name}</strong>
          <p>{targets(item)}</p>
          <small>{kgLabel(item.options[0])}</small>
          {evidence && <ExerciseEvidence id={item.options[0].exercise} evidence={evidence} />}
          {item.note && <p>{item.note}</p>}
          {item.options.length > 1 && (
            <details className="plan-alternatives">
              <summary>ท่าสำรอง {item.options.length - 1} ท่า</summary>
              {item.options.slice(1).map((o) => (
                <small key={o.exercise}>
                  {exercise(o.exercise).name} · {kgLabel(o)}
                </small>
              ))}
            </details>
          )}
        </li>
      ))}
    </ol>
  );
}
function ExerciseEvidence({
  id,
  evidence,
}: {
  id: string;
  evidence: NonNullable<PlanResult['evidence']>;
}) {
  const ref = evidence.byExercise[id];
  if (!ref)
    return <small className="plan-source">เลือกจากอุปกรณ์และรูปแบบการฝึก ยังไม่มีประวัติตรงท่า</small>;
  const date = new Date(ref.on + 'T12:00:00').toLocaleDateString('th-TH', { dateStyle: 'medium' });
  return (
    <small className="plan-source">
      {ref.source === 'pt'
        ? 'สมุด PT หน้า ' + ref.page
        : ref.source === 'strength'
          ? 'ประวัตินำเข้า'
          : 'ในแอป'}{' '}
      · {date} · {ref.sets} เซ็ต · {ref.reps.join('/')} ครั้ง
      {ref.perSideMinimum && ' (ข้างที่ทำน้อยกว่าในแต่ละเซ็ต)'}
    </small>
  );
}
export function Planner({
  scope,
  name,
  canStart,
  fitness,
  plans,
  onChange,
  onStart,
}: {
  onStart: (row: SavedPlan) => Promise<void>;
  scope: Scope;
  name: string;
  canStart: boolean;
  fitness: FitnessVersion;
  plans: SavedPlan[];
  onChange: (rows: SavedPlan[]) => void;
}) {
  const [plan, set] = useState<Plan | null>(null);
  const [suggestion, suggest] = useState<PlanResult>();
  const [source, edit] = useState<SavedPlan>();
  const [error, fail] = useState('');
  const [review, preview] = useState(false);
  const [busy, lock] = useState(false);
  const [hasMore, setMore] = useState(plans.length >= planPageSize);
  const [notice, tell] = useState('');
  function begin(saved?: SavedPlan) {
    const split = fitness.data.split;
    suggest(undefined);
    edit(saved);
    preview(false);
    fail('');
    tell('');
    window.scrollTo(0, 0);
    set(saved?.data ?? { title: split, split, date: dateInBangkok(), items: [] });
  }
  if (!plan)
    return (
      <div className="train-grid">
        <AiPlanner
          scope={scope}
          name={name}
          fitness={fitness}
          busy={busy}
          onManual={() => begin()}
          onPlan={(result) => {
            edit(undefined);
            suggest(result);
            tell('');
            fail('');
            set(result.plan);
            preview(true);
            window.scrollTo(0, 0);
          }}
        />
        <div className="panel train-stack">
          <div>
            <span className="eyebrow">
              <CalendarDays size={16} /> WORKOUTS
            </span>
            <h2>แผนของฉัน</h2>
          </div>
          {notice && <p role="status">{notice}</p>}
          {error && <p role="alert">{error}</p>}
          {!plans.length && <p>แผนที่บันทึกไว้จะปรากฏที่นี่</p>}
          {plans.map((row) => (
            <article key={row.id} className="train-stack train-plan">
              <div className="train-line">
                <b>
                  {row.data.title}{' '}
                  {row.data.origin === 'ai' && (
                    <span className="plan-ai-label">
                      <Sparkles size={13} /> AI
                    </span>
                  )}
                </b>
                <span className="train-tag">{row.approved ? 'ยืนยันแล้ว' : 'ฉบับร่าง'}</span>
              </div>
              <small>
                {new Date(row.data.date + 'T12:00:00').toLocaleDateString('th-TH', {
                  dateStyle: 'medium',
                })}{' '}
                · {row.data.title !== row.data.split && row.data.split + ' · '}
                {row.data.items.length} ท่า · {row.data.items.reduce((n, it) => n + it.sets, 0)} เซ็ต
              </small>
              <details>
                <summary>รายละเอียด</summary>
                <PlanSummary plan={row.data} />
              </details>
              <div className="plan-actions">
                {row.approved && (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={async () => {
                      lock(true);
                      try {
                        await onStart(row);
                      } catch (e) {
                        fail((e as Error).message);
                      } finally {
                        lock(false);
                      }
                    }}
                  >
                    <Play size={16} fill="currentColor" /> เริ่มฝึก
                  </button>
                )}
                <button className={row.approved ? 'secondary' : 'primary'} onClick={() => begin(row)}>
                  <PencilLine size={16} />
                  {row.approved ? 'ทำสำเนาและแก้ไข' : 'แก้ไขร่าง'}
                </button>
              </div>
            </article>
          ))}
          {hasMore && (
            <button
              className="secondary"
              disabled={busy}
              onClick={async () => {
                lock(true);
                fail('');
                try {
                  const rows = await listPlans(scope, plans.length);
                  onChange([...plans, ...rows]);
                  setMore(rows.length === planPageSize);
                } catch (e) {
                  fail((e as Error).message);
                } finally {
                  lock(false);
                }
              }}
            >
              ดูแผนก่อนหน้า
            </button>
          )}
        </div>
      </div>
    );
  const current = plan;
  const patch = (values: Partial<Plan>) => {
    suggest(undefined);
    set({ ...current, ...values });
    fail('');
  };
  const items = plan.items;
  function move(index: number, to: number) {
    const next = [...items];
    next.splice(to, 0, ...next.splice(index, 1));
    patch({ items: next });
  }
  async function save(approved: boolean, start = false) {
    if (busy) return;
    lock(true);
    try {
      const row = await savePlan(scope, fitness, current, approved, source);
      onChange([row, ...plans.filter((x) => x.id !== row.id)]);
      fail('');
      set(null);
      tell(approved ? 'ยืนยันแผนแล้ว กดเริ่มฝึกเพื่อบันทึกเซ็ต' : 'บันทึกร่างแล้ว');
      window.scrollTo(0, 0);
      if (start) await onStart(row);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      lock(false);
    }
  }
  return (
    <div className="train-grid">
      <div className="panel train-stack">
        {plan.origin === 'ai' && (
          <span className="plan-ai-label">
            <Sparkles size={16} /> แผนจาก AI · {name}
          </span>
        )}
        <h2>{review ? 'ตรวจแผนก่อนยืนยัน' : 'จัดแผนฝึก'}</h2>
        {review ? (
          <div>
            <strong>{plan.title}</strong>
            <p>
              {new Date(plan.date + 'T12:00:00').toLocaleDateString('th-TH', { dateStyle: 'medium' })}
              {plan.title !== plan.split && ' · ' + plan.split} · {items.length} ท่า
            </p>
            {suggestion && (
              <div className="ai-review-note">
                <b>ประมาณ {suggestion.estimatedMinutes} นาที</b>
                <p>
                  {suggestion.historyCount
                    ? 'ใช้ประวัติฝึก ' + suggestion.historyCount + ' ครั้งล่าสุดในช่วง 28 วัน'
                    : 'ยังไม่มีผลฝึกที่ตรงท่าในช่วง 28 วัน'}
                </p>
                {suggestion.evidence && (
                  <small>
                    มีบันทึกที่ใช้ได้ {suggestion.evidence.days} วัน รวมสมุด PT{' '}
                    {suggestion.evidence.sources.pt} วัน · คาร์ดิโอ 28 วัน ประมาณ{' '}
                    {suggestion.evidence.cardioMinutes} นาที · งด {suggestion.evidence.excluded} ท่า
                    {suggestion.evidence.bodyUsed
                      ? ' · ใช้แนวโน้ม InBody'
                      : suggestion.evidence.bodyRequested
                        ? ' · ยังไม่มีผล InBody ที่เทียบกันได้ จึงไม่ได้ใช้'
                        : ''}
                  </small>
                )}
                <small>
                  ตรวจท่าและเครื่องก่อนเริ่ม น้ำหนักอ้างอิงมาจากเซ็ตที่เคยทำ หากไม่มีค่าให้ระบุเมื่อฝึก
                </small>
              </div>
            )}
            <PlanSummary plan={plan} evidence={suggestion?.evidence} />
          </div>
        ) : (
          <>
            <label>
              ชื่อแผน
              <input
                value={plan.title}
                maxLength={100}
                onChange={(e) => patch({ title: e.target.value })}
              />
            </label>
            <div className="train-fields">
              <label>
                รูปแบบ
                <select
                  value={plan.split}
                  onChange={(e) =>
                    patch({
                      split: e.target.value as Split,
                      title: plan.title === plan.split ? e.target.value : plan.title,
                    })
                  }
                >
                  {splits.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                วันที่ฝึก
                <input type="date" value={plan.date} onChange={(e) => patch({ date: e.target.value })} />
              </label>
            </div>
            <p>เลือกท่าหลัก แล้วปรับน้ำหนักท่าสำรองแยกกันได้</p>
            {items.map((item, i) => (
              <article className="train-stack train-plan" key={i}>
                <div className="train-line">
                  <b>ท่าที่ {i + 1}</b>
                  <div className="train-choices">
                    <button aria-label="เลื่อนขึ้น" disabled={!i} onClick={() => move(i, i - 1)}>
                      <ArrowUp size={16} />
                    </button>
                    <button
                      aria-label="เลื่อนลง"
                      disabled={i === items.length - 1}
                      onClick={() => move(i, i + 1)}
                    >
                      <ArrowDown size={16} />
                    </button>
                    <button
                      aria-label="ลบท่า"
                      onClick={() => patch({ items: items.filter((_, j) => j !== i) })}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <ItemEditor
                  item={item}
                  profile={fitness.data}
                  update={(value) => patch({ items: items.map((x, k) => (k === i ? value : x)) })}
                />
              </article>
            ))}
            {items.length < 30 && (
              <PickExercise
                profile={fitness.data}
                onPick={(id) => patch({ items: [...items, planItem(id, fitness.data)] })}
              />
            )}
          </>
        )}
      </div>
      <div className="panel train-stack train-side">
        <span className="eyebrow">YOUR PLAN</span>
        <h2>
          {items.length} ท่า · {items.reduce((n, x) => n + x.sets, 0)} เซ็ต
        </h2>
        {fitness.data.health && <p>ข้อควรระวัง · {fitness.data.health}</p>}
        {error && <p role="alert">{error}</p>}
        {review ? (
          <>
            {plan.origin === 'ai' && canStart && (
              <button className="primary" disabled={busy} onClick={() => save(true, true)}>
                <Play size={17} fill="currentColor" />
                ยืนยันและเริ่มฝึก
              </button>
            )}
            <button
              className={plan.origin === 'ai' && canStart ? 'secondary' : 'primary'}
              disabled={busy}
              onClick={() => save(true)}
            >
              <Check size={18} />
              {plan.origin === 'ai' ? 'ยืนยันแผนไว้ก่อน' : 'ยืนยันแผน'}
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                preview(false);
                fail('');
              }}
            >
              แก้ไขแผน
            </button>
          </>
        ) : (
          <>
            <button
              className="primary"
              disabled={busy}
              onClick={() => {
                try {
                  checkPlan(plan, fitness.data);
                  preview(true);
                  fail('');
                  window.scrollTo(0, 0);
                } catch (e) {
                  fail((e as Error).message);
                }
              }}
            >
              ตรวจแผน
            </button>
            <button className="secondary" disabled={busy} onClick={() => save(false)}>
              บันทึกร่าง
            </button>
          </>
        )}
        <button className="textbutton" disabled={busy} onClick={() => set(null)}>
          ยกเลิก
        </button>
      </div>
    </div>
  );
}
