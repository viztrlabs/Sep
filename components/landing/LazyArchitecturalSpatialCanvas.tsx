'use client';

import React, { forwardRef, useEffect, useState } from 'react';
import Image from 'next/image';
import { Box } from 'lucide-react';
import type {
  ArchitecturalSpatialCanvasProps,
  SpatialViewportHandle,
} from '@/components/landing/ArchitecturalSpatialCanvas';

type CanvasComponentType = React.ForwardRefExoticComponent<
  ArchitecturalSpatialCanvasProps & React.RefAttributes<SpatialViewportHandle>
>;

let cachedCanvasComponent: CanvasComponentType | null = null;

const LazyArchitecturalSpatialCanvas = forwardRef<
  SpatialViewportHandle,
  ArchitecturalSpatialCanvasProps
>(function LazyArchitecturalSpatialCanvas(props, ref) {
  const [CanvasComponent, setCanvasComponent] = useState<CanvasComponentType | null>(
    () => cachedCanvasComponent
  );
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (cachedCanvasComponent) {
      setCanvasComponent(() => cachedCanvasComponent);
      return;
    }

    let cancelled = false;
    import('@/components/landing/ArchitecturalSpatialCanvas')
      .then((mod) => {
        cachedCanvasComponent = mod.default;
        if (!cancelled) {
          setCanvasComponent(() => mod.default);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (CanvasComponent) {
    return <CanvasComponent ref={ref} {...props} />;
  }

  return (
    <div className="relative w-full h-full min-h-[240px] bg-[#090d16] flex flex-col items-center justify-center gap-2 overflow-hidden">
      {props.fallbackImage && (
        <Image
          src={props.fallbackImage}
          alt={props.title || 'Spatial architectural preview'}
          fill
          sizes="(max-width: 1024px) 100vw, 65vw"
          referrerPolicy="no-referrer"
          className="object-cover object-center opacity-50"
        />
      )}
      <div className="relative z-10 flex flex-col items-center gap-2 text-xs font-mono text-[#D6DADF] bg-[#090d16]/75 backdrop-blur-sm px-4 py-2.5 rounded-xl border border-white/10">
        <Box className="w-4 h-4 text-[#63D7E8]" />
        <span>{loadFailed ? 'Interactive 3D preview unavailable' : 'Preparing spatial viewport…'}</span>
      </div>
    </div>
  );
});

export default LazyArchitecturalSpatialCanvas;
