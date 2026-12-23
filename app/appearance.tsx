'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { appearanceKey, headerColors, readAppearance, type Appearance } from '../lib/appearance';

const Theme = createContext<{ mode: Appearance; choose: (value: Appearance) => void } | null>(null);
export function useAppearance() {
  const value = useContext(Theme);
  if (!value) throw new Error('Missing AppearanceProvider');
  return value;
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Appearance | null>(null);
  useEffect(() => {
    const sync = () => setMode(readAppearance());
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key === appearanceKey) sync();
    };
    sync();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!mode) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = mode === 'system' ? (media.matches ? 'dark' : 'light') : mode;
      document.documentElement.dataset.theme = resolved;
      const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (meta) meta.content = headerColors[resolved];
    };
    apply();
    if (mode !== 'system') return;
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [mode]);

  function choose(value: Appearance) {
    setMode(value);
    try { localStorage.setItem(appearanceKey, value); } catch { /* Use in-memory preference. */ }
  }

  return <Theme.Provider value={{mode: mode ?? 'system', choose}}>{children}</Theme.Provider>;
}
