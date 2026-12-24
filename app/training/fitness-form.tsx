import { useState } from 'react';
import { Save, ShieldCheck } from 'lucide-react';
import { type Fitness, defaults } from '../../lib/training/profile';
import { equipment, exercises, splits, type Equipment } from '../../lib/training/catalog';
import type { Profile } from '../../lib/nutrition';

function toggle<T>(items: T[], id: T) {
  return items.includes(id) ? items.filter((x) => x !== id) : [...items, id];
}
export default function FitnessForm({
  initial,
  person,
  onSave,
}: {
  initial?: Fitness;
  person: Profile;
  onSave: (v: Fitness) => Promise<void>;
}) {
  const [p, set] = useState(initial ?? defaults);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  function patch(values: Partial<Fitness>) {
    set({ ...p, ...values });
  }
  function numeric(key: 'days' | 'minutes' | 'cardio', label: string, min: number, max: number) {
    return (
      <label>
        {label}
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          required
          value={Number.isNaN(p[key]) ? '' : p[key]}
          onChange={(e) =>
            patch({
              [key]: e.target.valueAsNumber,
              ...(key === 'cardio' ? { cardioProposed: false } : {}),
            })
          }
        />
      </label>
    );
  }
  return (
    <form
      className="train-grid fitness-editor"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError('');
        try {
          await onSave(p);
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="panel train-stack">
        <div>
          <h2>การฝึกของ{person.name}</h2>
          {!initial && <p>ตั้งโปรไฟล์ครั้งแรกเพื่อเลือกท่าที่เหมาะกับอุปกรณ์และข้อจำกัดของคุณ</p>}
          <small>
            {person.age} ปี · {person.height} ซม. · {person.weight} กก. จากหน้าตั้งค่า
          </small>
        </div>
        <label>
          เป้าหมายการฝึก
          <input
            required
            maxLength={150}
            placeholder="เช่น เพิ่มความแข็งแรง"
            value={p.goal}
            onChange={(e) => patch({ goal: e.target.value })}
          />
        </label>
        <div className="train-fields">
          <label>
            ประสบการณ์
            <select value={p.experience} onChange={(e) => patch({ experience: e.target.value })}>
              {['เริ่มต้น', 'ฝึกเป็นประจำ', 'มีประสบการณ์สูง'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            รูปแบบที่ชอบ
            <select
              value={p.split}
              onChange={(e) => patch({ split: e.target.value as Fitness['split'] })}
            >
              {splits.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {numeric('days', 'วันฝึก / สัปดาห์', 1, 7)}
          {numeric('minutes', 'นาที / ครั้ง', 1, 600)}
        </div>
        <label className="train-check">
          <input
            type="checkbox"
            checked={p.combined ?? false}
            onChange={(e) => patch({ combined: e.target.checked })}
          />
          รวมท่าขาในวัน Push และ Pull
        </label>
        <label>
          ยิมประจำ
          <input maxLength={100} value={p.gym} onChange={(e) => patch({ gym: e.target.value })} />
        </label>
        <fieldset>
          <legend>อุปกรณ์ที่ใช้ได้</legend>
          <div className="train-choices">
            {(Object.keys(equipment) as Equipment[]).map((g) => (
              <button
                type="button"
                key={g}
                aria-pressed={p.gear.includes(g)}
                onClick={() => patch({ gear: toggle(p.gear, g) })}
              >
                {equipment[g]}
              </button>
            ))}
          </div>
        </fieldset>
        <details>
          <summary>คาร์ดิโอและประวัติความแข็งแรง</summary>
          <div className="train-stack">
            {numeric('cardio', 'เป้าคาร์ดิโอ (นาที / สัปดาห์)', 0, 10080)}
            {p.cardioProposed && <small>ค่าเสนอจากประวัติ กรุณาทบทวนก่อนใช้เป็นเป้าหมาย</small>}
            <label>
              โซนหัวใจ (bpm)
              <input
                value={p.zones}
                maxLength={200}
                onChange={(e) => patch({ zones: e.target.value })}
              />
            </label>
            <label>
              สถิติอ้างอิงจากเทรนเนอร์
              <textarea
                maxLength={1000}
                value={p.references}
                onChange={(e) => patch({ references: e.target.value })}
              />
            </label>
          </div>
        </details>
      </div>
      <div className="panel train-stack">
        <div>
          <h2 className="limit-title">
            <ShieldCheck size={21} /> ข้อจำกัดการฝึก
          </h2>
          <p>เลือกท่าหรือการเคลื่อนไหวที่จะงด ระบบจะกันออกจากแผนและท่าทดแทนจนกว่าคุณจะเปลี่ยนเอง</p>
        </div>
        <label>
          อาการและข้อควรระวัง
          <textarea
            maxLength={1000}
            placeholder="บันทึกเพิ่มเติม เลือกข้อจำกัดที่ต้องงดด้านล่าง"
            value={p.health}
            onChange={(e) => patch({ health: e.target.value })}
          />
        </label>
        <details>
          <summary>งดการเคลื่อนไหว ({p.patterns.length})</summary>
          <div className="train-choices" role="group" aria-label="งดการเคลื่อนไหว">
            {Array.from(new Set(exercises.map((x) => x.pattern))).map((m) => (
              <button
                type="button"
                key={m}
                aria-pressed={p.patterns.includes(m)}
                onClick={() => patch({ patterns: toggle(p.patterns, m) })}
              >
                {m}
              </button>
            ))}
          </div>
        </details>
        {p.patterns.length > 0 && <small>งดอยู่ · {p.patterns.join(' · ')}</small>}
        {!!p.historyBlocks?.length && (
          <div className="train-hint">
            <b>ท่าที่งดตามประวัติ</b>
            <p>
              {exercises
                .filter((x) => p.historyBlocks?.includes(x.id))
                .map((x) => x.name)
                .join(' · ')}
            </p>
            <small>วันอื่นที่ไม่มีอาการจะไม่ปลดข้อจำกัดนี้เอง</small>
          </div>
        )}
        <details>
          <summary>งดเฉพาะท่า ({new Set([...p.blocked, ...(p.historyBlocks ?? [])]).size})</summary>
          {exercises.map((x) => (
            <label className="train-check" key={x.id}>
              <input
                type="checkbox"
                disabled={p.historyBlocks?.includes(x.id)}
                checked={p.blocked.includes(x.id) || !!p.historyBlocks?.includes(x.id)}
                onChange={() => patch({ blocked: toggle(p.blocked, x.id) })}
              />
              {x.name}
            </label>
          ))}
        </details>
        <p>นิวและเบ้นใช้บัญชีเดียวกัน ทั้งคู่ดูและแก้ข้อมูลนี้ได้</p>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          <Save size={17} />
          {busy ? 'กำลังบันทึก…' : 'บันทึกโปรไฟล์ฝึก'}
        </button>
      </div>
    </form>
  );
}
