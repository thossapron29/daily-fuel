'use client';
import { useEffect, useState } from 'react';
import { House, ChartNoAxesCombined, Utensils, Dumbbell, Scale } from 'lucide-react';
import { today } from '../lib/data';
import { dateAt, weekDates } from '../lib/overview';

export const foodTabs = ['Food diary', 'Pantry', 'My recipes'];
const destinations = [
  { name: 'Dashboard', short: 'Today', icon: House },
  { name: 'Overview', short: 'Overview', icon: ChartNoAxesCombined },
  { name: 'Food diary', short: 'Food', icon: Utensils },
  { name: 'Training', short: 'Training', icon: Dumbbell },
  { name: 'Weight log', short: 'Weight', icon: Scale },
];

const titles: Record<string, string> = {
  Overview: 'ภาพรวมโภชนาการ',
  'Food diary': 'อาหาร',
  Training: 'การฝึก',
  'Weight log': 'น้ำหนัก',
  Pantry: 'ตู้วัตถุดิบ',
  'My recipes': 'สูตรอาหาร',
  Settings: 'ตั้งค่า',
};

export function compactTitle(tab: string, day: string) {
  if (tab !== 'Dashboard') return titles[tab] ?? tab;
  return day === today()
    ? 'วันนี้'
    : dateAt(day).toLocaleDateString('th-TH', { weekday: 'long', timeZone: 'UTC' });
}

export function AppNavigation({ tab, navigate }: { tab: string; navigate: (name: string) => void }) {
  const active = foodTabs.includes(tab) ? 'Food diary' : tab;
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
          className={active === name ? 'selected' : ''}
          aria-current={active === name ? 'page' : undefined}
          onClick={() => navigate(name)}
        >
          <Icon size={17} aria-hidden="true" />
          <span className="nav-full">{name}</span>
          <span className="nav-compact">{short}</span>
        </button>
      ))}
    </nav>
  );
}

const weekdays = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];
export function MobileWeek({ day, onChange }: { day: string; onChange: (day: string) => void }) {
  const current = today();
  return (
    <div className="mobile-week" role="group" aria-label="เลือกวันในสัปดาห์">
      {weekDates(day).map((date, i) => (
        <button
          key={date}
          type="button"
          aria-pressed={date === day}
          aria-current={date === current ? 'date' : undefined}
          aria-label={dateAt(date).toLocaleDateString('th-TH', { dateStyle: 'full', timeZone: 'UTC' })}
          onClick={() => onChange(date)}
        >
          <span>{weekdays[i]}</span>
          <b>{Number(date.slice(-2))}</b>
        </button>
      ))}
    </div>
  );
}
