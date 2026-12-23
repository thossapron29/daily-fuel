'use client';

import {useRef, useState, type FormEvent} from 'react';
import {Check, ChevronDown, RotateCcw, SlidersHorizontal} from 'lucide-react';
import {
  activityOptions, applyGoal, bmr, calculateMacros, formulaName, goalOption, goalOptions,
  isCustomGoal, macroOption, macroOptions, macroTargets, target, tdee, validateNutritionProfile, type Profile,
} from '../lib/nutrition';
import DashboardSheet from './dashboard-sheet';

const tabs = {body:'ข้อมูลส่วนตัว', goal:'พลังงาน', macros:'สารอาหาร'};
export type EditorTab = keyof typeof tabs;

type Props = {
  profile: Profile;
  initialTab: EditorTab;
  onSave: (profile: Profile) => Promise<boolean>;
  dismiss: () => void;
  onSaved: () => void;
};

const signed = (value: number) => value > 0 ? `+${value.toLocaleString('th-TH')}` : value.toLocaleString('th-TH');
const display = (value: number | null) => value != null && Number.isFinite(value) && value > 0 ? value.toLocaleString('th-TH') : '—';

export default function NutritionSettings({profile, initialTab, onSave, dismiss, onSaved}: Props) {
  const [tab, setTab] = useState(initialTab);
  const [draft, setDraft] = useState(profile);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const advanced = useRef<HTMLDetailsElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const errors = validateNutritionProfile(draft);
  const valid = Object.keys(errors).length === 0;
  const custom = isCustomGoal(draft);
  const selected = goalOption(draft.goal);
  const selectedMacros = macroOption(draft.macro_plan);
  const macros = macroTargets(draft);
  const needsBodyData = Boolean(errors.sex || errors.age || errors.weight || errors.height || errors.activity || errors.body_fat);
  const maintenance = needsBodyData ? null : tdee(draft);

  function update(patch: Partial<Profile>) {
    setDraft(current => ({...current, ...patch}));
    setFailure('');
  }

  function switchTab(next: EditorTab) {
    setTab(next);
    form.current?.querySelector('.editor-fields')?.scrollTo(0, 0);
    form.current?.closest('.sheet-body')?.scrollTo(0, 0);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    // All three pages share a single draft. Reveal hidden fields before focusing a validation error.
    const field = Object.keys(errors)[0];
    const invalid = field ? form.current?.querySelector<HTMLElement>(`#nutrition-${field}`)
      : form.current?.querySelector<HTMLInputElement>('input:invalid');
    if (invalid || !valid) {
      const page = invalid?.closest<HTMLElement>('[data-panel]')?.dataset.panel;
      if (page === 'body' || page === 'goal' || page === 'macros') switchTab(page);
      if (advanced.current?.contains(invalid ?? null)) advanced.current.open = true;
      setFailure(Object.values(errors)[0] || 'ตรวจสอบตัวเลขและจำนวนตำแหน่งทศนิยม');
      requestAnimationFrame(() => invalid?.focus());
      return;
    }
    setFailure('');
    setSaving(true);
    try {
      if (await onSave(draft)) { onSaved(); return; }
      setFailure('บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง');
    } catch {
      setFailure('บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง');
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardSheet title={`แก้ไขเป้าหมายของ${profile.name}`} onDismiss={dismiss}>
      <form ref={form} className="nutrition-settings" onSubmit={save} noValidate>
        <div className="editor-tabs" role="group" aria-label="ตั้งค่าโภชนาการ">
          {(Object.keys(tabs) as EditorTab[]).map(key =>
            <button type="button" key={key} aria-pressed={tab === key} onClick={() => switchTab(key)}>{tabs[key]}</button>
          )}
        </div>
        <div className="editor-fields">
          <fieldset disabled={saving}>
          <legend className="sr-only">เป้าหมายรายวัน</legend>
          <section data-panel="body" hidden={tab !== 'body'}>
            <div className="profile-fields">
              <label className="wide" htmlFor="nutrition-name">ชื่อโปรไฟล์
                <input id="nutrition-name" required value={draft.name} onChange={e => update({name:e.target.value})}/>
              </label>
              <label htmlFor="nutrition-sex">เพศ
                <select id="nutrition-sex" value={draft.sex} onChange={e => update({sex:e.target.value as Profile['sex']})}>
                  <option value="female">หญิง</option><option value="male">ชาย</option>
                </select>
              </label>
              <label htmlFor="nutrition-age">อายุ (ปี)
                <input id="nutrition-age" type="number" inputMode="numeric" required min="18" max="120" step="1"
                  value={draft.age || ''} onChange={e => update({age:Number(e.target.value)})}/>
              </label>
              <label htmlFor="nutrition-weight">น้ำหนัก (kg)
                <input id="nutrition-weight" type="number" inputMode="decimal" required min="0.1" max="500" step="0.1"
                  value={draft.weight || ''} onChange={e => update({weight:Number(e.target.value)})}/>
              </label>
              <label htmlFor="nutrition-height">ส่วนสูง (cm)
                <input id="nutrition-height" type="number" inputMode="decimal" required min="50" max="250" step="0.1"
                  value={draft.height || ''} onChange={e => update({height:Number(e.target.value)})}/>
              </label>
              <label className="wide" htmlFor="nutrition-activity">กิจกรรม
                <select id="nutrition-activity" value={draft.activity} onChange={e => update({activity:Number(e.target.value)})}>
                  {activityOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <small>{activityOptions.find(o => o.value === draft.activity)?.description}</small>
              </label>
              <label className="wide" htmlFor="nutrition-body_fat">ไขมันในร่างกาย (%)
                <input id="nutrition-body_fat" type="number" inputMode="decimal" min="0.1" max="99.9" step="0.1"
                  value={draft.body_fat ?? ''} placeholder="ไม่ทราบ เว้นว่างได้"
                  onChange={e => update({body_fat:e.target.value === '' ? null : Number(e.target.value)})}/>
              </label>
            </div>
            <div className="formula-info">
              <b>{formulaName(draft)}</b>
              <small>{draft.body_fat == null ? 'คำนวณจากเพศ อายุ น้ำหนัก และส่วนสูง' : 'คำนวณจากน้ำหนักและมวลร่างกายที่ไม่ใช่ไขมัน'}</small>
              <small>BMR {display(needsBodyData ? null : Math.round(bmr(draft)))} kcal · TDEE {display(maintenance)} kcal</small>
            </div>
          </section>
          <section data-panel="goal" hidden={tab !== 'goal'}>
            <h3>เป้าหมายพลังงานต่อวัน</h3>
            <p>พลังงานที่ใช้ต่อวัน (TDEE) {display(maintenance)} kcal</p>
            {goalOptions.map(option => {
              const active = draft.goal === option.id;
              const adjustment = active ? draft.adjustment : option.adjustment;
              return (
                <label className="preset" key={option.id}>
                  <input type="radio" name="nutrition-goal" value={option.id} checked={active}
                    onChange={() => update(applyGoal(draft,option.id))}/>
                  <span><b>{option.description}</b><small>{option.label} · {adjustment === 0 ? 'เท่ากับ TDEE' : `${Number.isFinite(adjustment) ? signed(adjustment) : '—'} kcal`}</small></span>
                  <strong>{display(maintenance == null ? null : maintenance + adjustment)} <small>kcal</small></strong>
                </label>
              );
            })}
            <details className="editor-advanced" ref={advanced}>
              <summary><span><SlidersHorizontal size={16}/>ตั้งค่าขั้นสูง{custom && ' · ปรับเอง'}</span><ChevronDown size={16}/></summary>
              <label htmlFor="nutrition-adjustment">ปรับจาก TDEE (kcal/วัน)
                <input id="nutrition-adjustment" type="number" required step="1"
                  value={Number.isFinite(draft.adjustment) ? draft.adjustment : ''}
                  onChange={e => update({adjustment:e.target.valueAsNumber})}/>
              </label>
              <small>ค่าลบลดจาก TDEE ค่าบวกเพิ่มจาก TDEE และ 0 คือเท่ากับ TDEE</small>
              <button type="button" className="textbutton" onClick={() => update(applyGoal(draft,draft.goal))}>
                <RotateCcw size={15}/>ใช้ค่าเริ่มต้นของ {selected.label} ({signed(selected.adjustment)} kcal)
              </button>
            </details>
          </section>
          <section data-panel="macros" hidden={tab !== 'macros'}>
            <h3>สัดส่วนสารอาหาร</h3>
            <p>คำนวณจากเป้าหมาย {display(valid ? target(draft) : null)} kcal ต่อวัน</p>
            {macroOptions.map(option => {
              const values = calculateMacros(target(draft), option.id);
              return (
                <label className="preset macro-preset" key={option.id}>
                  <input type="radio" name="macro-plan" value={option.id} checked={selectedMacros.id === option.id}
                    onChange={() => update({macro_plan:option.id})}/>
                  <span>
                    <b>{option.description}</b> <small>{option.label}</small>
                    <span className="macro-split" aria-hidden="true">
                      <i style={{width:`${option.protein}%`}}/><i style={{width:`${option.carbs}%`}}/><i style={{width:`${option.fat}%`}}/>
                    </span>
                    <span className="macro-preview">
                      {(['protein','carbs','fat'] as const).map((key,i) => (
                        <span key={key}>
                          <small>{['โปรตีน','คาร์บ','ไขมัน'][i]} {option[key]}%</small>
                          {display(valid ? values[key] : null)} g
                        </span>
                      ))}
                    </span>
                  </span>
                </label>
              );
            })}
            <small>โปรตีนและคาร์บ 4 kcal/g · ไขมัน 9 kcal/g ปัดเป็นกรัมเต็ม ยอดพลังงานอาจต่างเล็กน้อย</small>
          </section>
          </fieldset>
        </div>
        <div className="editor-save">
          {failure && <p role="alert">{failure}</p>}
          <div className="target-preview" aria-live="polite">
            <b>{selected.description}{custom && ' · ปรับเอง'} · {display(valid ? target(draft) : null)} kcal</b>
            <small>โปรตีน {display(valid ? macros.protein : null)} g · คาร์บ {display(valid ? macros.carbs : null)} g · ไขมัน {display(valid ? macros.fat : null)} g</small>
          </div>
          <button type="submit" className="primary" disabled={saving}>
            <Check size={18}/>{saving ? 'กำลังบันทึก…' : 'บันทึกเป้าหมาย'}
          </button>
        </div>
      </form>
    </DashboardSheet>
  );
}
