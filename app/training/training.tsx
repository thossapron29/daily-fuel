'use client';
import { useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import type { Profile } from '../../lib/nutrition';
import type { FitnessVersion } from '../../lib/training/profile';
import { clockDay } from '../../lib/training/archive';
import Library from './library';
import { latestProfile, saveFitness, type Scope } from '../../lib/training/storage';
import { Planner } from './planner';
import { listPlans, type SavedPlan } from '../../lib/training/plans';
import Live from './live';
import { History } from './history';
import { historyPage, type HistoryRow } from '../../lib/training/history';
import { beginSession, resumeSession, type Resume } from '../../lib/training/session-store';
import FitnessForm from './fitness-form';

const tabs = [
  { key: 'plans', name: 'แผนฝึก' },
  { key: 'history', name: 'ประวัติ' },
  { key: 'library', name: 'คลังท่า' },
];

function useTrainingDay() {
  const [day, setDay] = useState(() => clockDay(Date.now()));
  useEffect(() => {
    const update = () => setDay(clockDay(Date.now()));
    const timer = setInterval(update, 60000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return day;
}

export default function Training({
  scope,
  person,
  onSaved,
}: {
  scope: Scope;
  person: Profile;
  onSaved: () => void;
}) {
  const day = useTrainingDay();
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
  const navigate = (key: string) => {
    show(key);
    window.scrollTo(0, 0);
  };
  return (
    <div className="training" data-view={view}>
      <div className={view === 'live' ? 'sr-only' : 'training-header'}>
        <h1>{view === 'live' ? 'กำลังฝึก' : 'การฝึก'}</h1>
        {fitness && view !== 'live' && (
          <button
            className="fitness-shortcut"
            aria-pressed={view === 'fitness'}
            onClick={() => navigate('fitness')}
          >
            <SlidersHorizontal size={17} />
            โปรไฟล์ฝึก
          </button>
        )}
      </div>
      {fitness && (
        <div className="train-tabs" role="group" aria-label="ส่วนการฝึก">
          {work && (
            <button aria-pressed={view === 'live'} onClick={() => navigate('live')}>
              {view === 'live' ? 'กำลังฝึก' : 'ฝึกต่อ'}
            </button>
          )}
          {tabs.map(({ key, name }) => (
            <button key={key} aria-pressed={view === key} onClick={() => navigate(key)}>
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
          day={day}
          history={history}
          onHistory={() => navigate('history')}
          onResume={() => navigate('live')}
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
