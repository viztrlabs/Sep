'use client';

import dynamic from 'next/dynamic';
import { useAppStore } from '@/lib/store';
import GalleryViewer from '@/components/viewers/GalleryViewer';
import ToastNotification from '@/components/ui/ToastNotification';
import { PerformanceMonitor } from '@/components/analytics/performance-monitor';

// Heavy 3D / 360 viewers stay lazy-loaded and are only mounted when opened
const PanoramaViewer = dynamic(() => import('@/components/viewers/PanoramaViewer'), { ssr: false });
const ModelViewer = dynamic(() => import('@/components/viewers/ModelViewer'), { ssr: false });

/**
 * Client-side wrapper that mounts global viewers and overlays.
 * Lightweight overlays import statically to avoid fragile async chunk boundaries
 * in RootLayout, while heavy 3D/360 viewers mount only when opened.
 */
export default function GlobalViewers() {
  const panoramaModalOpen = useAppStore((s) => s.panoramaModalOpen);
  const modelViewerOpen = useAppStore((s) => s.modelViewerOpen);

  return (
    <>
      <GalleryViewer />
      {panoramaModalOpen ? <PanoramaViewer /> : null}
      {modelViewerOpen ? <ModelViewer /> : null}
      <ToastNotification />
      <PerformanceMonitor />
    </>
  );
}
