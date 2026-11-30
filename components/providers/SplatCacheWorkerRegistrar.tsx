'use client';

import { useEffect } from 'react';
import { registerSplatServiceWorker } from '@/lib/xr/splat-asset-cache';

/**
 * Silently registers the Gaussian Splat LoD asset Service Worker (/splat-sw.js)
 * so .spz/.ply/.splat/.ksplat/.sog assets persist across browser sessions.
 */
export default function SplatCacheWorkerRegistrar() {
  useEffect(() => {
    void registerSplatServiceWorker();
  }, []);

  return null;
}
