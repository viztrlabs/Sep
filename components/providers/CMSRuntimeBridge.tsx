'use client';

import { useEffect } from 'react';
import { useCMSStore } from '@/lib/cms-store';

const FONT_STACK_MAP: Record<string, string> = {
  Manrope: "'Manrope', ui-sans-serif, system-ui, sans-serif",
  'Plus Jakarta Sans': "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
  'DM Sans': "'DM Sans', 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
  'Playfair Display': "'Playfair Display', Georgia, serif",
  Outfit: "'Outfit', 'Manrope', ui-sans-serif, system-ui, sans-serif",
  Syne: "'Syne', 'Manrope', ui-sans-serif, system-ui, sans-serif",
  'Space Grotesk': "'Manrope', ui-sans-serif, system-ui, sans-serif",
  'Cabinet Grotesk': "'Manrope', ui-sans-serif, system-ui, sans-serif",
  'JetBrains Mono': "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
  'Space Mono': "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
  Inter: "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
};

const DEFAULT_PRIMARY = '#63D7E8';
const DEFAULT_ACCENT = '#0B7A8C';

export default function CMSRuntimeBridge() {
  const themeCustomization = useCMSStore((s) => s.themeCustomization);
  const hydrateFromServer = useCMSStore((s) => s.hydrateFromServer);

  // Hydrate published server config once on mount if present
  useEffect(() => {
    let active = true;
    fetch('/api/cms/config', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !payload?.success || !payload?.data) return;
        hydrateFromServer(payload.data);
      })
      .catch(() => {
        // Ignore offline/initial default fallback
      });
    return () => {
      active = false;
    };
  }, [hydrateFromServer]);

  // Apply custom CMS palette, typography, and layout density live to document CSS variables
  useEffect(() => {
    if (typeof document === 'undefined' || !themeCustomization) return;
    const root = document.documentElement;
    const primary = themeCustomization.colorPalette?.primary;
    const accent = themeCustomization.colorPalette?.accent;
    const headingFont = themeCustomization.typography?.headingFont;
    const bodyFont = themeCustomization.typography?.bodyFont;

    if (primary && primary.toUpperCase() !== DEFAULT_PRIMARY) {
      root.style.setProperty('--vz-accent', primary);
    } else if (accent && accent.toUpperCase() !== DEFAULT_ACCENT) {
      root.style.setProperty('--vz-accent', accent);
    } else {
      root.style.removeProperty('--vz-accent');
    }

    if (headingFont && FONT_STACK_MAP[headingFont]) {
      root.style.setProperty('--font-manrope', FONT_STACK_MAP[headingFont]);
    }
    if (bodyFont && FONT_STACK_MAP[bodyFont]) {
      root.style.setProperty('--font-body-sans', FONT_STACK_MAP[bodyFont]);
    }

    root.setAttribute('data-cms-layout', themeCustomization.layoutMode || 'Spaced Architectural');
  }, [themeCustomization]);

  return null;
}
