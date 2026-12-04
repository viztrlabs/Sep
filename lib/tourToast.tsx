'use client';

import React, { useEffect, useState } from 'react';

type ToastTone = 'info' | 'success' | 'error' | 'warning';

interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

type Listener = (items: ToastItem[]) => void;

const listeners = new Set<Listener>();
let items: ToastItem[] = [];

function notify() {
  const snapshot = [...items];
  listeners.forEach((fn) => fn(snapshot));
}

function push(message: string, tone: ToastTone = 'info', durationMs = 3200): string {
  const id = `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  items = [...items, { id, message, tone }];
  notify();
  if (typeof window !== 'undefined') {
    window.setTimeout(() => dismiss(id), durationMs);
  }
  return id;
}

function dismiss(id?: string): void {
  items = id ? items.filter((t) => t.id !== id) : [];
  notify();
}

export const tourToast = Object.assign(
  (message: string) => push(message, 'info'),
  {
    info: (message: string) => push(message, 'info'),
    success: (message: string) => push(message, 'success'),
    error: (message: string) => push(message, 'error', 4500),
    warning: (message: string) => push(message, 'warning', 3800),
    dismiss,
  }
);

export function TourToastViewport() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    setToasts([...items]);
    listeners.add(setToasts);
    return () => {
      listeners.delete(setToasts);
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => {
        const toneClass =
          t.tone === 'error'
            ? 'bg-rose-950/95 border-rose-500/40 text-rose-100'
            : t.tone === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100'
              : t.tone === 'warning'
                ? 'bg-amber-950/95 border-amber-500/40 text-amber-100'
                : 'bg-zinc-900/95 border-white/15 text-zinc-100';

        return (
          <div
            key={t.id}
            className={`pointer-events-auto px-3.5 py-2 rounded-xl border text-xs font-medium shadow-lg backdrop-blur-md ${toneClass}`}
          >
            {t.message}
          </div>
        );
      })}
    </div>
  );
}
