import { exercise, conventions } from '../../lib/training/catalog';
import type { PlanResult } from '../../lib/training/generation';
import type { Option, Plan, PlanItem } from '../../lib/training/plans';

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
