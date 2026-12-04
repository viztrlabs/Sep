'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

export type ThemeId = 'light' | 'dark' | 'system' | string;

interface ThemeContextValue {
  theme: ThemeId;
  resolvedTheme: 'light' | 'dark';
  previewThemeId: ThemeId | null;
  setTheme: (next: ThemeId) => void;
  previewTheme: (next: ThemeId | null) => void;
  cycleLightDarkSystem: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  resolvedTheme: 'dark',
  previewThemeId: null,
  setTheme: () => {},
  previewTheme: () => {},
  cycleLightDarkSystem: () => {},
});

const STORAGE_KEY = 'viztr-theme';

function computeResolved(id: ThemeId): 'light' | 'dark' {
  if (id === 'light') return 'light';
  if (id === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'dark';
  }
  return 'dark';
}

function applyThemeToDocument(activeId: ThemeId, settingId: ThemeId) {
  if (typeof document === 'undefined') return;
  const resolved = computeResolved(activeId);
  const effectiveId = activeId === 'system' ? resolved : activeId;
  const root = document.documentElement;
  root.classList.remove('light', 'dark', 'theme-light', 'theme-dark');
  root.classList.add(resolved);
  root.classList.add(`theme-${effectiveId}`);
  root.setAttribute('data-theme', effectiveId);
  root.setAttribute('data-theme-setting', settingId);
  root.style.colorScheme = resolved;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>('dark');
  const [previewThemeId, setPreviewThemeId] = useState<ThemeId | null>(null);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('dark');

  useEffect(() => {
    try {
      const saved = (localStorage.getItem(STORAGE_KEY) as ThemeId | null) || 'dark';
      setThemeState(saved);
      const res = computeResolved(saved);
      setResolvedTheme(res);
      applyThemeToDocument(saved, saved);
    } catch {
      applyThemeToDocument('dark', 'dark');
    }
  }, []);

  useEffect(() => {
    const active = previewThemeId || theme;
    const res = computeResolved(active);
    setResolvedTheme(res);
    applyThemeToDocument(active, theme);
  }, [theme, previewThemeId]);

  useEffect(() => {
    if (theme !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      const res = mq.matches ? 'dark' : 'light';
      setResolvedTheme(res);
      applyThemeToDocument('system', 'system');
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, [theme]);

  const setTheme = useCallback((next: ThemeId) => {
    setThemeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const previewTheme = useCallback((next: ThemeId | null) => {
    setPreviewThemeId(next);
  }, []);

  const cycleLightDarkSystem = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeId = prev === 'light' ? 'dark' : prev === 'dark' ? 'system' : 'light';
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {}
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      theme,
      resolvedTheme,
      previewThemeId,
      setTheme,
      previewTheme,
      cycleLightDarkSystem,
    }),
    [theme, resolvedTheme, previewThemeId, setTheme, previewTheme, cycleLightDarkSystem]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
