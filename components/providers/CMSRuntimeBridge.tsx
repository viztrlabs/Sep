'use client';

import { useEffect } from 'react';
import { CMS_LIVE_SYNC_CHANNEL, useCMSStore } from '@/lib/cms-store';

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

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const DEFAULT_PRIMARY = '#63D7E8';
const DEFAULT_ACCENT = '#0B7A8C';
const DEFAULT_BACKGROUND = '#101316';

function hexToRgba(hex: string, alpha: number): string | null {
  if (!HEX_COLOR_RE.test(hex)) return null;
  const raw = hex.slice(1);
  const full =
    raw.length === 3
      ? raw
          .split('')
          .map((c) => c + c)
          .join('')
      : raw;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function CMSRuntimeBridge() {
  const themeCustomization = useCMSStore((s) => s.themeCustomization);
  const hydrateFromServer = useCMSStore((s) => s.hydrateFromServer);

  // Rehydrate persisted local CMS state after client hydration, then sync published server config
  useEffect(() => {
    let active = true;
    void Promise.resolve(useCMSStore.persist.rehydrate()).finally(() => {
      if (!active) return;
      fetch('/api/cms/config', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((payload) => {
          if (!active || !payload?.success || !payload?.data) return;
          hydrateFromServer(payload.data);
        })
        .catch(() => {
          // Ignore offline/initial default fallback
        });
    });
    return () => {
      active = false;
    };
  }, [hydrateFromServer]);

  // Real-time cross-tab & preview-iframe sync (no page reload or deployment required)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(CMS_LIVE_SYNC_CHANNEL);
        channel.onmessage = (event) => {
          const msg = event?.data;
          if (msg?.type === 'cms:live-update' && msg?.payload && typeof msg.payload === 'object') {
            hydrateFromServer(msg.payload);
          }
        };
      } catch {
        channel = null;
      }
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== 'viztr-cms-store-v3' || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue);
        if (parsed?.state) {
          hydrateFromServer(parsed.state);
        }
      } catch {
        // Ignore malformed storage entries
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      channel?.close();
    };
  }, [hydrateFromServer]);

  // Apply custom CMS palette, typography, and layout density live to document CSS variables
  useEffect(() => {
    if (typeof document === 'undefined' || !themeCustomization) return;
    const root = document.documentElement;
    const primary = themeCustomization.colorPalette?.primary?.trim();
    const accent = themeCustomization.colorPalette?.accent?.trim();
    const background = themeCustomization.colorPalette?.background?.trim();
    const headingFont = themeCustomization.typography?.headingFont;
    const bodyFont = themeCustomization.typography?.bodyFont;

    if (primary && HEX_COLOR_RE.test(primary) && primary.toUpperCase() !== DEFAULT_PRIMARY) {
      root.style.setProperty('--vz-accent', primary);
      const subtle = hexToRgba(primary, 0.14);
      const glow = hexToRgba(primary, 0.24);
      if (subtle) root.style.setProperty('--vz-accent-subtle', subtle);
      if (glow) root.style.setProperty('--accent-glow', glow);
    } else {
      root.style.removeProperty('--vz-accent');
      root.style.removeProperty('--vz-accent-subtle');
      root.style.removeProperty('--accent-glow');
    }

    if (accent && HEX_COLOR_RE.test(accent) && accent.toUpperCase() !== DEFAULT_ACCENT) {
      root.style.setProperty('--vz-accent-hover', accent);
    } else {
      root.style.removeProperty('--vz-accent-hover');
    }

    if (background && HEX_COLOR_RE.test(background) && background.toUpperCase() !== DEFAULT_BACKGROUND) {
      root.style.setProperty('--vz-bg-canvas', background);
    } else {
      root.style.removeProperty('--vz-bg-canvas');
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
