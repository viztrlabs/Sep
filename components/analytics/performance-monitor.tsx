'use client';

import { useEffect } from 'react';
import { createClient, isSupabaseBrowserAuthReady } from '@/lib/supabase/client';

type VitalPayload = {
  name: 'LCP' | 'FID' | 'CLS' | 'FCP' | 'TTFB';
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  id: string;
};

const REPORT_URL = '/api/analytics';
const SESSION_KEY = 'viztr_session_id';

function getSessionId(): string {
  if (typeof window === 'undefined') return 'server';
  const existing = sessionStorage.getItem(SESSION_KEY);
  if (existing) return existing;
  const id = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  sessionStorage.setItem(SESSION_KEY, id);
  return id;
}

function sendVitals(items: VitalPayload[]) {
  if (typeof navigator === 'undefined') return;
  const sessionId = getSessionId();
  const perf = items.map((item) => ({
    kind: 'perf',
    sessionId,
    ts: Date.now(),
    metric: item.name,
    value: item.value,
    rating: item.rating,
    id: item.id,
  }));

  const payload = JSON.stringify({ sessionId, perf });
  const blob = new Blob([payload], { type: 'application/json' });
  if (navigator.sendBeacon) {
    navigator.sendBeacon(REPORT_URL, blob);
  } else {
    fetch(REPORT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {
      // ignore telemetry network errors
    });
  }
}

function ratingFor(name: string, value: number): VitalPayload['rating'] {
  const thresholds: Record<string, [number, number]> = {
    LCP: [2500, 4000],
    FID: [100, 300],
    CLS: [0.1, 0.25],
    FCP: [1800, 3000],
    TTFB: [800, 1800],
  };
  const [good, poor] = thresholds[name] || [0, Infinity];
  if (value <= good) return 'good';
  if (value <= poor) return 'needs-improvement';
  return 'poor';
}

export function PerformanceMonitor() {
  useEffect(() => {
    if (typeof window === 'undefined' || !isSupabaseBrowserAuthReady()) return;

    let active = true;
    let cleanup: (() => void) | undefined;

    void createClient().auth.getUser().then(({ data }) => {
      if (!active || !data.user) return;
      const entries: VitalPayload[] = [];

      const trySend = () => {
        if (!entries.length) return;
        sendVitals(entries);
        entries.length = 0;
      };

      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'largest-contentful-paint') {
            entries.push({
              name: 'LCP',
              value: entry.startTime,
              rating: ratingFor('LCP', entry.startTime),
              id: entry.name || entry.entryType,
            });
          }
          if (entry.entryType === 'first-input') {
            const fidEntry = entry as PerformanceEventTiming;
            const fidValue = fidEntry.processingStart - entry.startTime;
            entries.push({
              name: 'FID',
              value: fidValue,
              rating: ratingFor('FID', fidValue),
              id: entry.name || entry.entryType,
            });
          }
          if (entry.entryType === 'layout-shift') {
            const clsEntry = entry as PerformanceEntry & { value?: number };
            entries.push({
              name: 'CLS',
              value: clsEntry.value ?? 0,
              rating: ratingFor('CLS', clsEntry.value ?? 0),
              id: entry.name || entry.entryType,
            });
          }
        }
      });

      try {
        observer.observe({ type: 'largest-contentful-paint', buffered: true });
        observer.observe({ type: 'first-input', buffered: true });
        observer.observe({ type: 'layout-shift', buffered: true });
      } catch {}

      const onHidden = () => trySend();
      window.addEventListener('visibilitychange', onHidden);

      const paint = performance.getEntriesByType('paint').find(
        (entry) => entry.name === 'first-contentful-paint'
      );
      if (paint) {
        entries.push({
          name: 'FCP',
          value: paint.startTime,
          rating: ratingFor('FCP', paint.startTime),
          id: paint.name,
        });
      }

      const nav = (performance.getEntriesByType('navigation') as PerformanceNavigationTiming[])[0];
      if (nav) {
        entries.push({
          name: 'TTFB',
          value: nav.responseStart,
          rating: ratingFor('TTFB', nav.responseStart),
          id: 'navigation',
        });
        trySend();
      }

      cleanup = () => {
        window.removeEventListener('visibilitychange', onHidden);
        observer.disconnect();
      };
    });

    return () => {
      active = false;
      cleanup?.();
    };
  }, []);

  return null;
}
