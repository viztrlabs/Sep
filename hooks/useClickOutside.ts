'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Invokes `onOutsideClick` whenever a pointerdown happens outside `ref` while `active` is true.
 * Uses capture phase so WebGL/canvas handlers cannot swallow the event before dismissal.
 */
export function useClickOutside(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  onOutsideClick: () => void
) {
  useEffect(() => {
    if (!active) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (ref.current && target && !ref.current.contains(target)) {
        onOutsideClick();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [ref, active, onOutsideClick]);
}
