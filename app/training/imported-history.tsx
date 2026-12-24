import { useEffect, useState } from 'react';
import { Archive, ChevronRight } from 'lucide-react';
import {
  type ArchiveRow,
  type ImportedMove,
  kinds,
  loadArchive,
  secondsToTime,
  performance,
} from '../../lib/training/archive';
import type { Scope } from '../../lib/training/storage';

const day = (value: string) =>
  new Date(value + 'T12:00:00').toLocaleDateString('th-TH', { dateStyle: 'medium' });
const units: Record<string, string> = {
  total: 'กก. รวม',
  per_dumbbell: 'กก. ต่อลูก',
  per_side_reported: 'กก. ต่อข้าง',
  machine_stack: 'กก. ตามเครื่อง',
  assistance: 'กก. ช่วยพยุง',
  as_written: 'ตามที่จด',
};
function line(move: ImportedMove) {
  if (move.status === 'skipped') return 'ข้ามท่านี้';
  if (!move.sets.length) return 'ไม่มีผลเซ็ต';
  return move.sets
    .map((s) => {
      const load = s.pin ?? (s.bodyweight ? 'น้ำหนักตัว' : s.weight_kg);
      const result = s.seconds
        ? s.seconds + ' วิ'
        : s.meters
          ? s.meters + ' ม.'
          : s.kcal
            ? s.kcal + ' kcal'
            : (s.reps ?? 'ไม่ทราบครั้ง');
      return (
        (s.role === 'warmup' ? 'วอร์ม ' : s.role === 'drop' ? 'ดรอป ' : '') +
        (load != null ? load + ' × ' : '') +
        result +
        (s.parts ? ' (' + s.parts.join('+') + ')' : '')
      );
    })
    .join(' · ');
}
function summary(row: ArchiveRow) {
  const d = row.payload;
  switch (row.kind) {
    case 'strength':
    case 'pt': {
      if (row.verification === 'attendance') return d.name + ' · ไปฝึก ไม่มีจำนวนเซ็ต';
      const sets = d.exercises?.reduce((n, m) => n + performance(m, row.kind).length, 0) ?? 0;
      return d.name + ' · ' + sets + ' เซ็ตที่มีจำนวนครั้ง';
    }
    case 'cardio':
      return 'เดินบนลู่ · ' + secondsToTime(d.duration_seconds!) + ' นาที · ' + d.distance_km + ' กม.';
    case 'blood_pressure':
      return (
        d.systolic_mmhg +
        '/' +
        d.diastolic_mmhg +
        ' mmHg · ชีพจร ' +
        d.pulse_bpm +
        (d.motion_flag ? ' · พบการขยับ' : '')
      );
    case 'inbody':
      return d.device + ' · ' + d.weight_kg + ' กก. · ไขมัน ' + d.fat_pct + '%';
    case 'injury':
      return (d.trigger ?? 'อัปเดต') + ' · ' + d.site;
    case 'profile':
      return 'ข้อมูล ณ วันนำเข้า';
  }
}
function Details({ row }: { row: ArchiveRow }) {
  const d = row.payload;
  if (row.kind === 'pt' || row.kind === 'strength')
    return (
      <>
        {row.kind === 'pt' && (
          <small>ถอดจากสมุด PT หน้า {row.source_page} · ไม่นับวอร์ม ช่องว่าง และท่าที่ข้าม</small>
        )}
        {d.duration_seconds != null && (
          <small>
            เวลา {secondsToTime(d.duration_seconds)} นาที · RPE {d.session_rpe ?? '—'}
          </small>
        )}
        {d.exercises?.map((move, i) => (
          <div className="record-move" key={i}>
            <b>{move.name}</b>
            <p>{line(move)}</p>
            <small>
              {move.sets.length > 0 && units[move.weight_convention]} {move.sides}{' '}
              {move.status === 'confirmed' && ' · ตรวจยืนยันแล้ว'}
              {move.missing_load && ' · ระบุน้ำหนักไม่ครบ'}
              {move.status === 'review' && ' · รอตรวจ'}
            </small>
            {move.pain && <small>{move.pain}</small>}
          </div>
        ))}
      </>
    );
  if (row.kind === 'inbody')
    return (
      <>
        <p>
          กล้ามเนื้อโครงร่าง {d.muscle_kg} กก. · วัดด้วย {d.device}
        </p>
        <small>ดูเวลาและรุ่นเครื่องก่อนเทียบผลแต่ละครั้ง</small>
        <dl>
          {Object.entries(d.fields ?? {}).map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value || '—'}</dd>
            </div>
          ))}
        </dl>
      </>
    );
  if (row.kind === 'blood_pressure')
    return (
      <p>
        {d.device} · {d.motion_flag ? 'เครื่องตรวจพบการขยับระหว่างวัด' : 'ไม่มีธงแจ้งการขยับ'}
      </p>
    );
  if (row.kind === 'cardio')
    return (
      <>
        <p>
          เวลาและระยะทางจาก{' '}
          {d.metric_sources?.duration_seconds === 'treadmill' ? 'ลู่วิ่ง' : 'Apple Watch'} · ชีพจรเฉลี่ย{' '}
          {d.avg_hr_bpm} bpm · พลังงานกิจกรรมโดยประมาณ {d.active_kcal} kcal จากนาฬิกา
        </p>
        <small>บันทึกเป็นกิจกรรมเดียว</small>
        {[
          ['ลู่วิ่ง', d.treadmill],
          ['Apple Watch', d.apple_watch],
        ].map(
          ([label, device]) =>
            device && (
              <div className="record-move" key={String(label)}>
                <b>{String(label)}</b>
                <dl>
                  {Object.entries(device).map(([key, value]) => (
                    <div key={key}>
                      <dt>{key.replaceAll('_', ' ')}</dt>
                      <dd>{value ?? '—'}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ),
        )}
      </>
    );
  if (row.kind === 'injury')
    return (
      <p>
        {d.pain_during_exercise_0_to_10 != null
          ? 'ระหว่างฝึก ' +
            d.pain_during_exercise_0_to_10 +
            '/10 · หลังฝึก ' +
            d.pain_afterward_0_to_10 +
            '/10'
          : 'ระหว่าง Push Day ' + (d.pain_during_push_day_0_to_10 ?? '—') + '/10'}{' '}
        · บันทึกนี้ไม่ปลดข้อจำกัดเดิม
      </p>
    );
  return (
    <p>
      ส่วนสูงจากไฟล์ {d.height_cm} ซม. · เป้าหมาย {d.strength_training_days_per_week_goal} วัน/สัปดาห์
      ครั้งละ {d.strength_session_duration_minutes_target} นาที · ค่าจากไฟล์ไม่เปลี่ยนเป้าอาหาร
    </p>
  );
}

export function ImportedHistory({ scope, compact }: { scope: Scope; compact: boolean }) {
  const [expanded, setExpanded] = useState(!compact);
  const [records, setRecords] = useState<ArchiveRow[]>();
  const [kind, setKind] = useState<string>('all');
  const [query, search] = useState('');
  const [limit, show] = useState(8);
  const [error, fail] = useState(false);
  const [version, retry] = useState(0);
  useEffect(() => {
    let disposed = false;
    loadArchive(scope)
      .then((rows) => {
        if (!disposed) setRecords(rows);
      })
      .catch(() => {
        if (!disposed) fail(true);
      });
    return () => {
      disposed = true;
    };
  }, [scope.owner, scope.person, version]);
  if (error)
    return (
      <button
        className="secondary"
        onClick={() => {
          fail(false);
          retry(version + 1);
        }}
      >
        ลองโหลดประวัตินำเข้าอีกครั้ง
      </button>
    );
  if (!records) return <small role="status">กำลังโหลดประวัตินำเข้า…</small>;
  if (records.length === 0) return null;
  const visible = records.filter(
    (r) =>
      (kind === 'all' || kind === r.kind) &&
      [r.observed_on, summary(r), ...(r.payload.exercises?.map((e) => e.name) ?? [])]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <section className="panel train-stack archive">
      <button
        className="archive-heading"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <Archive size={19} />
        <span>ประวัตินำเข้า</span>
        <small>{records.length} รายการ</small>
        <ChevronRight size={17} />
      </button>
      {expanded && (
        <>
          <small>
            {visible.length} จาก {records.length} รายการ · เวลาไทย
          </small>
          <div className="train-fields">
            <label>
              ประเภทข้อมูล
              <select
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value);
                  show(8);
                }}
              >
                <option value="all">ทั้งหมด</option>
                {Object.entries(kinds).map(([id, title]) => (
                  <option value={id} key={id}>
                    {title} ({records.filter((r) => r.kind === id).length})
                  </option>
                ))}
              </select>
            </label>
            <label>
              ค้นหาประวัติ
              <input
                type="search"
                placeholder="ชื่อท่า / วันที่"
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  show(8);
                }}
              />
            </label>
          </div>
          <div>
            {!visible.length && <p>ไม่มีรายการที่ตรงกับการค้นหา</p>}
            {visible.slice(0, limit).map((row) => (
              <details key={row.source_key}>
                <summary>
                  <div>
                    <small>
                      {day(row.observed_on)} {row.local_time?.slice(0, 5)} · {kinds[row.kind]}
                      {row.source_page ? ' หน้า ' + row.source_page : ''}
                      {row.verification === 'partial'
                        ? ' · ข้อมูลบางส่วน'
                        : row.verification === 'review'
                          ? ' · รอตรวจ'
                          : ''}
                    </small>
                    <b>{summary(row)}</b>
                  </div>
                  <ChevronRight size={18} />
                </summary>
                <Details row={row} />
              </details>
            ))}
          </div>
          {visible.length > limit && (
            <button className="secondary" onClick={() => show(limit + 12)}>
              ดูเพิ่ม
            </button>
          )}
        </>
      )}
    </section>
  );
}
