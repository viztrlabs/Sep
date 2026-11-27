'use client';

import { useState, useCallback } from 'react';

export function useHistoryState<T>(initialValue: T) {
  const [past, setPast] = useState<T[]>([]);
  const [present, setPresent] = useState<T>(initialValue);
  const [future, setFuture] = useState<T[]>([]);

  const set = useCallback((next: T | ((prev: T) => T)) => {
    setPresent((curr) => {
      const value = typeof next === 'function' ? (next as (p: T) => T)(curr) : next;
      setPast((p) => [...p.slice(-49), curr]);
      setFuture([]);
      return value;
    });
  }, []);

  const undo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const prev = p[p.length - 1];
      setFuture((f) => [present, ...f]);
      setPresent(prev);
      return p.slice(0, -1);
    });
  }, [present]);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setPast((p) => [...p, present]);
      setPresent(next);
      return f.slice(1);
    });
  }, [present]);

  const reset = useCallback((val?: T) => {
    setPast([]);
    if (val !== undefined) {
      setPresent(val);
    }
    setFuture([]);
  }, []);

  return [
    present,
    set,
    {
      undo,
      redo,
      reset,
      canUndo: past.length > 0,
      canRedo: future.length > 0,
    },
  ] as const;
}
