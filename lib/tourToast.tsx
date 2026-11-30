'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export type TourToastTone = 'success' | 'error' | 'info';

export interface TourToastItem {
  id: number;
  tone: TourToastTone;
  message: string;
}

type Listener = (item: TourToastItem) => void;
const listeners = new Set<Listener>();
let seq = 1;

function emit(tone: TourToastTone, message: string) {
  const item: TourToastItem = { id: seq++, tone, message };
  listeners.forEach((fn) => fn(item));
}

export const tourToast = {
  success: (message: string) => emit('success', message),
  error: (message: string) => emit('error', message),
  info: (message: string) => emit('info', message),
};

export function TourToastViewport() {
  const [items, setItems] = useState<TourToastItem[]>([]);

  useEffect(() => {
    const onToast: Listener = (item) => {
      setItems((prev) => [...prev.slice(-3), item]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((t) => t.id !== item.id));
      }, 3200);
    };
    listeners.add(onToast);
    return () => {
      listeners.delete(onToast);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 pointer-events-none"
    >
      {items.map((item) => {
        const borderClass =
          item.tone === 'error'
            ? 'border-rose-500/50 text-rose-200'
            : item.tone === 'success'
            ? 'border-cyan-400/50 text-cyan-200'
            : 'border-white/20 text-[#F3F0E9]';
        return (
          <div
            key={item.id}
            className={`pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#090d16]/95 border ${borderClass} shadow-2xl text-xs font-mono max-w-xs`}
          >
            {item.tone === 'success' && <CheckCircle2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />}
            {item.tone === 'error' && <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
            {item.tone === 'info' && <Info className="w-3.5 h-3.5 text-[#929BA4] shrink-0" />}
            <span className="flex-1">{item.message}</span>
            <button
              type="button"
              onClick={() => setItems((prev) => prev.filter((t) => t.id !== item.id))}
              aria-label="Dismiss notification"
              className="text-[#929BA4] hover:text-white cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
