'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export type ThemeId = 'light' | 'dark' | 'system' | string;

interface ThemeContextValue {
  theme: ThemeId;
  resolvedTheme: 'light' | 'dark';
  previewThemeId: ThemeId | null;
  setTheme: (id: ThemeId) => void;
  previewTheme: (id: ThemeId | null) => void;
  cycleLightDarkSystem: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'system',
  resolvedTheme: 'dark',
  previewThemeId: null,
  setTheme: () => {},
  previewTheme: () => {},
  cycleLightDarkSystem: () => {},
});

function applyThemeToDOM(activeId: ThemeId, savedSetting: ThemeId) {
  if (typeof window === 'undefined') return;
  const systemDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;
  const mode: 'light' | 'dark' =
    activeId === 'system'
      ? systemDark
        ? 'dark'
        : 'light'
      : activeId === 'light'
      ? 'light'
      : 'dark';
  const themeId = activeId === 'system' ? mode : activeId;
  const el = document.documentElement;
  el.classList.remove('light', 'dark', 'theme-light', 'theme-dark', 'theme-system');
  el.classList.add(mode, `theme-${themeId}`);
  if (savedSetting === 'system') el.classList.add('theme-system');
  el.setAttribute('data-theme', themeId);
  el.setAttribute('data-theme-setting', savedSetting);
  el.style.colorScheme = mode;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>('system');
  const [previewThemeId, setPreviewThemeId] = useState<ThemeId | null>(null);
  const [systemDark, setSystemDark] = useState(true);

  useEffect(() => {
    try {
      const saved = (localStorage.getItem('viztr-theme') as ThemeId) || 'system';
      setThemeState(saved);
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      setSystemDark(mq.matches);
      applyThemeToDOM(saved, saved);
      const onChange = (e: MediaQueryListEvent) => {
        setSystemDark(e.matches);
      };
      mq.addEventListener?.('change', onChange);
      return () => mq.removeEventListener?.('change', onChange);
    } catch {
      return undefined;
    }
  }, []);

  const activeTheme = previewThemeId ?? theme;
  const resolvedTheme: 'light' | 'dark' =
    activeTheme === 'system'
      ? systemDark
        ? 'dark'
        : 'light'
      : activeTheme === 'light'
      ? 'light'
      : 'dark';

  useEffect(() => {
    applyThemeToDOM(activeTheme, theme);
  }, [activeTheme, theme, systemDark]);

  const setTheme = useCallback((id: ThemeId) => {
    setThemeState(id);
    try {
      localStorage.setItem('viztr-theme', id);
    } catch {}
    applyThemeToDOM(id, id);
  }, []);

  const previewTheme = useCallback((id: ThemeId | null) => {
    setPreviewThemeId(id);
  }, []);

  const cycleLightDarkSystem = useCallback(() => {
    const order: ThemeId[] = ['light', 'dark', 'system'];
    const idx = order.indexOf(theme);
    const next = order[(idx + 1) % order.length];
    setTheme(next);
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        previewThemeId,
        setTheme,
        previewTheme,
        cycleLightDarkSystem,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
