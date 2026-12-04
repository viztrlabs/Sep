'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { SpatialServiceType } from '@/lib/xr/universal-state';

const SESSION_STORAGE_KEY = 'viztr_xr_telemetry_session_id';
const HEARTBEAT_INTERVAL_MS = 30_000;

export function getOrCreateTelemetrySessionId(): string {
  if (typeof window === 'undefined') return 'ssr-session';
  try {
    const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && existing.length >= 8) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `xr_${crypto.randomUUID()}`
        : `xr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `xr_${Date.now().toString(36)}`;
  }
}

export function dispatchTelemetryView(params: {
  slug: string;
  serviceType: SpatialServiceType;
  sessionId?: string;
}): void {
  if (typeof window === 'undefined' || !params.slug) return;
  const sessionId = params.sessionId || getOrCreateTelemetrySessionId();
  const payload = {
    event: 'VIEW' as const,
    slug: params.slug,
    serviceType: params.serviceType,
    sessionId,
    referrer: document.referrer || undefined,
    route: window.location.pathname,
  };

  void fetch('/api/telemetry/view', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    // Non-blocking telemetry
  });
}

export function dispatchTelemetryQrScan(params: {
  slug: string;
  serviceType: SpatialServiceType;
  format: 'WEBAR' | 'VR';
  sessionId?: string;
}): void {
  if (typeof window === 'undefined' || !params.slug) return;
  const sessionId = params.sessionId || getOrCreateTelemetrySessionId();
  const payload = {
    event: 'QR_SCAN' as const,
    format: params.format,
    slug: params.slug,
    serviceType: params.serviceType,
    sessionId,
    route: window.location.pathname,
  };

  void fetch('/api/telemetry/view', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    // Non-blocking telemetry
  });
}

export function dispatchTelemetryHeartbeat(params: {
  slug: string;
  serviceType: SpatialServiceType;
  durationSeconds: number;
  deltaSeconds?: number;
  sessionId?: string;
  useBeacon?: boolean;
}): void {
  if (typeof window === 'undefined' || !params.slug) return;
  const sessionId = params.sessionId || getOrCreateTelemetrySessionId();
  const body = JSON.stringify({
    sessionId,
    slug: params.slug,
    serviceType: params.serviceType,
    durationSeconds: Math.max(0, Math.round(params.durationSeconds)),
    deltaSeconds: params.deltaSeconds ?? 30,
    route: window.location.pathname,
  });

  if (params.useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    const blob = new Blob([body], { type: 'application/json' });
    const sent = navigator.sendBeacon('/api/telemetry/heartbeat', blob);
    if (sent) return;
  }

  void fetch('/api/telemetry/heartbeat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {
    // Non-blocking telemetry
  });
}

/**
 * Tracks showcase view impressions, 30s active-visibility duration heartbeats,
 * Beacon API unmount/visibility flushes, and Mobile AR/VR QR scan events.
 */
export function useShowcaseTelemetry(options: {
  slug: string;
  serviceType: SpatialServiceType;
  enabled?: boolean;
}) {
  const { slug, serviceType, enabled = true } = options;
  const sessionIdRef = useRef<string>('');
  const mountTsRef = useRef<number>(0);
  const lastViewKeyRef = useRef<string>('');
  const lastHeartbeatTsRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled || !slug) return;

    const sessionId = getOrCreateTelemetrySessionId();
    sessionIdRef.current = sessionId;
    if (!mountTsRef.current) {
      mountTsRef.current = Date.now();
      lastHeartbeatTsRef.current = mountTsRef.current;
    }

    const viewKey = `${slug}::${serviceType}`;
    if (lastViewKeyRef.current !== viewKey) {
      lastViewKeyRef.current = viewKey;
      dispatchTelemetryView({ slug, serviceType, sessionId });
    }
  }, [slug, serviceType, enabled]);

  useEffect(() => {
    if (!enabled || !slug) return;

    const sessionId = sessionIdRef.current || getOrCreateTelemetrySessionId();

    const sendDuration = (useBeacon: boolean) => {
      const started = mountTsRef.current || Date.now();
      const now = Date.now();
      const totalDurationSec = Math.max(1, Math.round((now - started) / 1000));
      const deltaSec = Math.max(1, Math.round((now - (lastHeartbeatTsRef.current || started)) / 1000));
      lastHeartbeatTsRef.current = now;
      dispatchTelemetryHeartbeat({
        slug,
        serviceType,
        durationSeconds: totalDurationSec,
        deltaSeconds: deltaSec,
        sessionId,
        useBeacon,
      });
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        sendDuration(false);
      }
    }, HEARTBEAT_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        sendDuration(true);
      }
    };

    const handlePageHide = () => {
      sendDuration(true);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.clearInterval(intervalId);
      sendDuration(true);
    };
  }, [slug, serviceType, enabled]);

  const trackQrScan = useCallback(
    (format?: 'WEBAR' | 'VR') => {
      const resolvedFormat: 'WEBAR' | 'VR' = format || (serviceType === 'VR' ? 'VR' : 'WEBAR');
      dispatchTelemetryQrScan({
        slug,
        serviceType,
        format: resolvedFormat,
        sessionId: sessionIdRef.current || getOrCreateTelemetrySessionId(),
      });
    },
    [slug, serviceType]
  );

  return { trackQrScan };
}
