'use client';
import { useEffect, useState } from 'react';
import { BookOpen, SlidersHorizontal } from 'lucide-react';
import { TrainingIcon } from '../section-icons';
import type { Profile } from '../../lib/nutrition';
import { exercises, conventions, equipment, allowed, alternatives } from '../../lib/training/catalog';
import type { FitnessVersion, Fitness } from '../../lib/training/profile';
import { latestProfile, saveFitness, type Scope } from '../../lib/training/storage';
import { Planner } from './planner';
import { listPlans, type SavedPlan } from '../../lib/training/plans';
import Live from './live';
import { Movement } from './movement';
import { History } from './history';
import { historyPage, type HistoryRow } from '../../lib/training/history';
import { History as HistoryIcon } from 'lucide-react';
import { beginSession, resumeSession, type Resume } from '../../lib/training/session-store';
import FitnessForm from './fitness-form';

function Library({ profile }: { profile: Fitness }) {
  const [search, set] = useState('');
  const items = exercises.filter((x) =>
    [x.name, x.alias, x.pattern, x.primary, x.secondary, equipment[x.gear]]
      .join(' ')
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <div className="panel train-stack">
      <div>
        <span className="eyebrow">EXERCISES</span>
        <h2>คลังท่า · {items.length}</h2>
      </div>
      <input
        type="search"
        aria-label="ค้นหาท่า"
        placeholder="ค้นหาชื่อท่า กล้ามเนื้อ หรืออุปกรณ์"
        value={search}
        onChange={(e) => set(e.target.value)}
      />
      <div className="train-library">
        {items.map((x) => (
          <details key={x.id}>
            <summary>
              {x.name}
              <small>
                {x.primary} · {conventions[x.convention]}
                {x.unilateral ? ' · ทีละข้าง' : ''}
                {!allowed(x, profile) ? ' · งดหรือไม่มีอุปกรณ์' : ''}
              </small>
            </summary>
            <p>
              {x.alias} · {x.pattern} · กล้ามเนื้อรอง {x.secondary}
            </p>
            <div className="train-demo">
              <Movement item={x} />
              <p>{x.instruction}</p>
            </div>
            <p>
              ท่าทดแทนที่ใช้ได้ ·{' '}
              {alternatives(x, profile)
                .map((y) => y.name)
                .join(' / ') || 'ยังไม่มี'}
            </p>
          </details>
        ))}
      </div>
    </div>
  );
}

const tabs = [
  { key: 'plans', name: 'แผนฝึก', icon: TrainingIcon },
  { key: 'history', name: 'ประวัติ', icon: HistoryIcon },
  { key: 'fitness', name: 'โปรไฟล์ฝึก', icon: SlidersHorizontal },
  { key: 'library', name: 'คลังท่า', icon: BookOpen },
];
export default function Training({
  scope,
  person,
  onSaved,
}: {
  scope: Scope;
  person: Profile;
  onSaved: () => void;
}) {
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [work, setWork] = useState<Resume | null>(null);
  const [plans, setPlans] = useState<SavedPlan[]>([]);
  const [view, show] = useState('fitness');
  const [fitness, setFitness] = useState<FitnessVersion | null>();
  const [error, setError] = useState('');
  const [reload, retry] = useState(0);
  useEffect(() => {
    let stale = false;
    setError('');
    Promise.all([latestProfile(scope), listPlans(scope), resumeSession(scope), historyPage(scope)])
      .then(([row, rows, active, past]) => {
        if (!stale) {
          setFitness(row);
          setHistory(past);
          setPlans(rows);
          setWork(active);
          show(active ? 'live' : row ? 'plans' : 'fitness');
        }
      })
      .catch((e) => {
        if (!stale) setError(e.message);
      });
    return () => {
      stale = true;
    };
  }, [scope.owner, scope.person, reload]);
  if (error)
    return (
      <div className="alert" role="alert">
        {error}
        <button className="secondary" onClick={() => retry(reload + 1)}>
          ลองอีกครั้ง
        </button>
      </div>
    );
  if (fitness === undefined) return <p role="status">กำลังโหลดการฝึก…</p>;
  return (
    <div className="training">
      {fitness && (
        <div className="train-choices train-tabs">
          {work && (
            <button aria-pressed={view === 'live'} onClick={() => show('live')}>
              {view === 'live' ? 'กำลังฝึก' : 'ฝึกต่อ'}
            </button>
          )}
          {tabs.map(({ key, name, icon: Icon }) => (
            <button key={key} aria-pressed={view === key} onClick={() => show(key)}>
              <Icon size={17} />
              {name}
            </button>
          ))}
        </div>
      )}
      {view === 'fitness' && (
        <FitnessForm
          initial={fitness?.data}
          person={person}
          onSave={async (data) => {
            const next = await saveFitness(scope, data, fitness?.version ?? 0);
            setFitness(next);
            onSaved();
            show('plans');
            window.scrollTo(0, 0);
          }}
        />
      )}
      {fitness && view === 'plans' && (
        <Planner
          name={person.name}
          canStart={!work}
          scope={scope}
          fitness={fitness}
          plans={plans}
          onChange={setPlans}
          onStart={async (row) => {
            if (work) throw Error('มีการฝึกที่ยังไม่จบ เลือก “ฝึกต่อ” เพื่อกลับไปจบการฝึกก่อน');
            const session = await beginSession(scope, row);
            setWork({ session });
            show('live');
            window.scrollTo(0, 0);
          }}
        />
      )}
      {fitness && view === 'history' && <History rows={history} scope={scope} update={setHistory} />}
      {fitness && work && (
        <div hidden={view !== 'live'}>
          <Live
            key={work.session.id}
            scope={scope}
            initial={work}
            fitness={fitness.data}
            name={person.name}
            history={history}
            onComplete={() => {
              setWork(null);
              show('history');
              window.scrollTo(0, 0);
              historyPage(scope)
                .then(setHistory)
                .catch((e) => setError(e.message));
            }}
          />
        </div>
      )}
      {fitness && view === 'library' && <Library profile={fitness.data} />}
    </div>
  );
}
