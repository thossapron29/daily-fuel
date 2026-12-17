'use client';
import { useEffect, useState } from 'react';
import { BookOpen, Dumbbell, SlidersHorizontal } from 'lucide-react';
import type { Profile } from '../../lib/nutrition';
import { exercises, conventions, equipment, allowed, alternatives } from '../../lib/training/catalog';
import type { FitnessVersion, Fitness } from '../../lib/training/profile';
import { latestProfile, saveFitness, type Scope } from '../../lib/training/storage';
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
            <p>{x.instruction}</p>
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
  const [view, show] = useState('fitness');
  const [fitness, setFitness] = useState<FitnessVersion | null>();
  const [error, setError] = useState('');
  const [reload, retry] = useState(0);
  useEffect(() => {
    let stale = false;
    setError('');
    latestProfile(scope)
      .then((row) => {
        if (!stale) {
          setFitness(row);
          show(row ? 'library' : 'fitness');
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
            show('library');
            window.scrollTo(0, 0);
          }}
        />
      )}
      {fitness && view === 'library' && <Library profile={fitness.data} />}
    </div>
  );
}
