import { useEffect, useRef, useState } from 'react';
import { Clock3, Sparkles, LoaderCircle, PencilLine, ChevronLeft } from 'lucide-react';
import { exercises, splits, type Split } from '../../lib/training/catalog';
import type { FitnessVersion } from '../../lib/training/profile';
import type { PlanRequest, PlanResult } from '../../lib/training/generation';
import { checkPlan } from '../../lib/training/plans';
import type { Scope } from '../../lib/training/storage';

type Props = {
  scope: Scope;
  fitness: FitnessVersion;
  name: string;
  busy: boolean;
  onBack: () => void;
  onManual: () => void;
  onPlan: (result: PlanResult) => void;
};
export default function AiPlanner({ scope, fitness, name, busy, onBack, onManual, onPlan }: Props) {
  const [split, chooseSplit] = useState<Split>(fitness.data.split);
  const [time, setTime] = useState(String(Math.max(10, Math.min(180, fitness.data.minutes))));
  const [readiness, chooseReadiness] = useState<PlanRequest['readiness']>('normal');
  const [includeBody, toggleBody] = useState(false);
  const [error, fail] = useState('');
  const [loading, setLoading] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  function cancel() {
    active.current?.abort();
    active.current = null;
    setLoading(false);
  }
  async function generate() {
    if (active.current || busy) return;
    if (!scope.db) {
      fail('เข้าสู่ระบบ Daily Fuel เพื่อสร้างแผนด้วย AI');
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    fail('');
    setLoading(true);
    try {
      const { data, error } = await scope.db.auth.getSession();
      if (error || !data.session || data.session.user.id !== scope.owner)
        throw Error('กรุณาเข้าสู่ระบบใหม่');
      const args: PlanRequest = {
        profileId: scope.person,
        fitnessId: fitness.id,
        minutes: Number(time),
        split,
        readiness,
        ...(includeBody ? { includeBody: true } : {}),
      };
      if (controller.signal.aborted) return;
      const response = await fetch('/api/training-plan', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + data.session.access_token,
        },
        body: JSON.stringify(args),
      });
      const result = await response.json();
      if (!response.ok)
        throw Error(typeof result?.error === 'string' ? result.error : 'สร้างแผนไม่ได้ ลองใหม่อีกครั้ง');
      if (controller.signal.aborted) return;
      checkPlan(result.plan, fitness.data);
      onPlan(result);
    } catch (err) {
      if (!controller.signal.aborted)
        fail(
          err instanceof TypeError || err instanceof SyntaxError
            ? 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง'
            : (err as Error).message,
        );
    } finally {
      if (active.current === controller) {
        active.current = null;
        setLoading(false);
      }
    }
  }
  const profile = fitness.data;
  return (
    <form
      className="panel train-stack train-intro ai-planner"
      onSubmit={(e) => {
        e.preventDefault();
        void generate();
      }}
    >
      <button
        type="button"
        className="textbutton back-to-plans"
        onClick={() => {
          cancel();
          onBack();
        }}
      >
        <ChevronLeft size={16} />
        กลับไปหน้าแผน
      </button>
      <div className="ai-plan-heading">
        <span className="ai-plan-mark">
          <Sparkles size={24} />
        </span>
        <div>
          <h2>แผนวันนี้ของ{name}</h2>
          <p>
            {profile.goal}
            {profile.gym ? ' · ' + profile.gym : ''}
          </p>
        </div>
      </div>
      <fieldset className="train-stack" disabled={loading || busy}>
        <div className="train-fields">
          <label>
            รูปแบบการฝึก
            <select value={split} onChange={(e) => chooseSplit(e.target.value as Split)}>
              {splits.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            เวลาที่มี (นาที)
            <span className="ai-time">
              <Clock3 size={17} />
              <input
                type="number"
                min="10"
                max="180"
                step="1"
                inputMode="numeric"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </span>
          </label>
        </div>
        <div className="ai-intensity" role="group" aria-label="ความพร้อมวันนี้">
          {(['fresh', 'normal', 'light'] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={readiness === key}
              onClick={() => chooseReadiness(key)}
            >
              {{ fresh: 'สดชื่น', normal: 'ฝึกปกติ', light: 'วันนี้ขอเบา ๆ' }[key]}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="ai-context">
        <details>
          <summary>ข้อมูลที่ใช้จัดแผน</summary>
          <p>ประวัติในแอปและสมุด PT ที่นำเข้า · ผลจริงช่วง 28 วัน · คาร์ดิโอ · ข้อจำกัดของ{name}</p>
          {profile.combined && ['Push', 'Pull'].includes(split) && (
            <small>รูปแบบของคุณรวมท่าขาในวัน {split}</small>
          )}
        </details>
        {!!profile.historyBlocks?.length && (
          <small>
            งดตามประวัติ ·{' '}
            {profile.historyBlocks
              .map((id) => exercises.find((x) => x.id === id)?.name ?? id)
              .join(' และ ')}
          </small>
        )}
        <label className="train-check">
          <input
            type="checkbox"
            checked={includeBody}
            disabled={loading || busy}
            onChange={(e) => toggleBody(e.target.checked)}
          />
          ใช้แนวโน้ม InBody หากมีข้อมูลเทียบได้
        </label>
      </div>
      <div className="ai-plan-actions">
        <button className="primary" type="submit" disabled={loading || busy || !scope.db}>
          {loading ? (
            <>
              <LoaderCircle size={18} />
              กำลังจัดแผน…
            </>
          ) : (
            <>
              <Sparkles size={18} />
              สร้างแผนด้วย AI
            </>
          )}
        </button>
        {loading ? (
          <button type="button" className="textbutton" onClick={cancel}>
            ยกเลิก
          </button>
        ) : (
          <button type="button" disabled={busy} className="textbutton" onClick={onManual}>
            <PencilLine size={16} />
            จัดแผนเอง
          </button>
        )}
      </div>
      {loading && <small role="status">กำลังเลือกท่าและจัดเซ็ตตามเวลาและประวัติของ{name}</small>}
      {error && <p role="alert">{error}</p>}
      {scope.db ? (
        <small>
          กดสร้างเพื่อส่งเป้าหมาย ประสบการณ์ ความพร้อม ท่าที่ใช้ได้ และสรุปการฝึกให้ OpenAI
          {includeBody ? ' รวมถึงแนวโน้ม InBody' : ''} โดยไม่ส่งเอกสาร ความดัน หรือบันทึกอาการเจ็บ
        </small>
      ) : (
        <small>โหมดสาธิตจัดแผนเองได้ เข้าสู่ระบบเพื่อใช้ AI</small>
      )}
      {profile.health && <small>ตรวจข้อควรระวังและเลือกท่าที่ต้องงดในโปรไฟล์ก่อนสร้างแผน</small>}
    </form>
  );
}
