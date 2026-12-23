'use client';
import { useEffect, useMemo, useState } from 'react';
import { HomeIcon, TrendIcon, MealIcon, TrainingIcon, BodyScaleIcon } from './section-icons';
import { today, type Entry } from '../lib/data';
import { dateAt, weekDates } from '../lib/overview';

const destinations = [
  { name: 'Dashboard', short: 'หน้าหลัก', icon: HomeIcon },
  { name: 'Overview', short: 'สถิติ', icon: TrendIcon },
  { name: 'Food diary', short: 'อาหาร', icon: MealIcon },
  { name: 'Training', short: 'ฝึก', icon: TrainingIcon },
  { name: 'Weight log', short: 'น้ำหนัก', icon: BodyScaleIcon },
];

const titles: Record<string, string> = {
  Overview: 'สถิติโภชนาการ',
  'Food diary': 'อาหาร',
  Training: 'การฝึก',
  'Weight log': 'น้ำหนัก',
  Settings: 'ตั้งค่า',
  'AI usage': 'ค่าใช้จ่าย AI รายเดือน',
};

export function compactTitle(tab: string, day: string) {
  if (tab !== 'Dashboard') return titles[tab] ?? tab;
  return day === today()
    ? 'วันนี้'
    : dateAt(day).toLocaleDateString('th-TH', { weekday: 'long', timeZone: 'UTC' });
}

export function AppNavigation({ tab, navigate }: { tab: string; navigate: (name: string) => void }) {
  const [typing, setTyping] = useState(false);

  // The on-screen keyboard can cover a fixed bar or push it over a numeric input.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    function check() {
      const input = document.activeElement?.matches(
        'textarea,input:not([type=checkbox],[type=radio]),[contenteditable=true]',
      );
      setTyping(
        Boolean(input && viewport && viewport.scale === 1 && window.innerHeight - viewport.height > 120),
      );
    }
    viewport.addEventListener('resize', check);
    document.addEventListener('focusin', check);
    document.addEventListener('focusout', check);
    return () => {
      viewport.removeEventListener('resize', check);
      document.removeEventListener('focusin', check);
      document.removeEventListener('focusout', check);
    };
  }, []);

  return (
    <nav className="app-navigation" aria-label="Main navigation" data-keyboard={typing || undefined}>
      {destinations.map(({ name, short, icon: Icon }) => (
        <button
          key={name}
          className={tab === name ? 'selected' : ''}
          aria-current={tab === name ? 'page' : undefined}
          onClick={() => navigate(name)}
        >
          <Icon size={19} />
          <span className="nav-full">{name}</span>
          <span className="nav-compact">{short}</span>
        </button>
      ))}
    </nav>
  );
}

const weekdays = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];
export function DashboardWeek({ day, onChange, entries }: {
  day: string;
  onChange: (day: string) => void;
  entries: Entry[];
}) {
  const logged = useMemo(() => new Set(entries.map(entry => entry.date)), [entries]);
  const current = today();
  return (
    <div className="mobile-week" role="group" aria-label="เลือกวันในสัปดาห์">
      {weekDates(day).map((date, i) => (
        <button
          key={date}
          type="button"
          aria-pressed={date === day}
          aria-current={date === current ? 'date' : undefined}
          data-logged={logged.has(date) || undefined}
          aria-label={dateAt(date).toLocaleDateString('th-TH', { dateStyle: 'full', timeZone: 'UTC' }) +
            (logged.has(date) ? ' มีมื้อที่บันทึก' : '')}
          onClick={() => onChange(date)}
        >
          <span>{weekdays[i]}</span>
          <b>{Number(date.slice(-2))}</b>
        </button>
      ))}
    </div>
  );
}
