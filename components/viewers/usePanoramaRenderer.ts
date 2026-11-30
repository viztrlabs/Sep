'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { ThreePanoramaEngine } from '@/lib/xr/three-panorama-engine';

export interface PanoramaViewState {
  yaw: number;
  pitch: number;
  fov: number;
}

interface UseMarzipanoPanoramaOptions {
  viewportRef: RefObject<HTMLDivElement | null>;
  view: PanoramaViewState;
  onViewChange?: (view: PanoramaViewState) => void;
  isActive: boolean;
  imageUrl: string;
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const MIN_FOV = 40;
const MAX_FOV = 100;

function toRadians(value: number) {
  return value * DEG_TO_RAD;
}

function toDegrees(value: number) {
  return value * RAD_TO_DEG;
}

function normalizeYaw(value: number) {
  return ((value % 360) + 360) % 360;
}

function readEngineView(engine: ThreePanoramaEngine): PanoramaViewState {
  const v = engine.getView();
  return {
    yaw: normalizeYaw(toDegrees(v.yaw)),
    pitch: toDegrees(v.pitch),
    fov: Math.round(toDegrees(v.fov) * 100) / 100,
  };
}

function viewParameters(view: PanoramaViewState) {
  return {
    yaw: toRadians(view.yaw),
    pitch: toRadians(view.pitch),
    fov: toRadians(Math.max(MIN_FOV, Math.min(MAX_FOV, view.fov))),
  };
}

export function useMarzipanoPanorama({
  viewportRef,
  view,
  onViewChange,
  isActive,
  imageUrl,
}: UseMarzipanoPanoramaOptions) {
  const engineRef = useRef<ThreePanoramaEngine | null>(null);
  const pendingViewRef = useRef<PanoramaViewState | null>(null);
  const latestViewRef = useRef(view);
  const latestOnViewChangeRef = useRef(onViewChange);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  latestViewRef.current = view;
  latestOnViewChangeRef.current = onViewChange;

  const destroy = useCallback(() => {
    if (engineRef.current) {
      try {
        engineRef.current.destroy();
      } catch {
        // ignore cleanup errors
      }
      engineRef.current = null;
    }
  }, []);

  const setView = useCallback((nextView: PanoramaViewState) => {
    const engine = engineRef.current;
    if (!engine) {
      pendingViewRef.current = nextView;
      return;
    }
    engine.setView(viewParameters(nextView), true);
  }, []);

  const zoomBy = useCallback((delta: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    const currentFovDeg = toDegrees(engine.getView().fov);
    const nextFov = Math.max(MIN_FOV, Math.min(MAX_FOV, currentFovDeg + delta));
    engine.setView({ fov: toRadians(nextFov) }, true);
  }, []);

  const screenToView = useCallback(
    (clientX: number, clientY: number) => {
      const viewport = viewportRef.current;
      const engine = engineRef.current;
      if (!viewport || !engine) return null;

      const rect = viewport.getBoundingClientRect();
      const coordinates = engine.screenToCoordinates(clientX - rect.left, clientY - rect.top);
      if (!coordinates) return null;

      return {
        yaw: normalizeYaw(toDegrees(coordinates.yaw)),
        pitch: toDegrees(coordinates.pitch),
      };
    },
    [viewportRef]
  );

  const screenToHotspotCoords = useCallback(
    (clientX: number, clientY: number) => {
      const coordinates = screenToView(clientX, clientY);
      if (!coordinates) return null;

      return {
        xPercent: Math.round((coordinates.yaw / 360) * 1000) / 10,
        yPercent: Math.round((50 - (coordinates.pitch / 90) * 50) * 10) / 10,
      };
    },
    [screenToView]
  );

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const current = readEngineView(engine);
    const yawChanged = Math.abs(current.yaw - normalizeYaw(view.yaw)) > 0.01;
    const pitchChanged = Math.abs(current.pitch - view.pitch) > 0.01;
    const fovChanged = Math.abs(current.fov - view.fov) > 0.01;

    if (yawChanged || pitchChanged || fovChanged) {
      engine.setView(
        {
          ...(yawChanged ? { yaw: toRadians(view.yaw) } : {}),
          ...(pitchChanged ? { pitch: toRadians(view.pitch) } : {}),
          ...(fovChanged ? { fov: toRadians(view.fov) } : {}),
        },
        true
      );
    }
  }, [view]);

  useEffect(() => {
    if (!isActive) return;

    const viewport = viewportRef.current;
    if (!viewport) return;

    let cancelled = false;
    let unsubView: (() => void) | null = null;

    const initialize = async () => {
      try {
        setIsLoading(true);
        setError(null);
        destroy();

        const initialView = pendingViewRef.current ?? latestViewRef.current;
        const engine = new ThreePanoramaEngine(viewport, viewParameters(initialView), {
          minFovRad: toRadians(MIN_FOV),
          maxFovRad: toRadians(MAX_FOV),
        });
        engineRef.current = engine;

        unsubView = engine.onViewChange(() => {
          if (!cancelled) {
            latestOnViewChangeRef.current?.(readEngineView(engine));
          }
        });

        if (imageUrl) {
          await engine.loadImage(imageUrl);
        }
        if (cancelled) return;

        if (pendingViewRef.current) {
          engine.setView(viewParameters(pendingViewRef.current), true);
          pendingViewRef.current = null;
        }

        latestOnViewChangeRef.current?.(readEngineView(engine));
        setIsLoading(false);
      } catch (reason) {
        if (!cancelled) {
          setError(
            reason instanceof Error ? reason.message : 'Failed to initialize panorama viewer'
          );
          setIsLoading(false);
        }
      }
    };

    initialize();

    return () => {
      cancelled = true;
      unsubView?.();
      destroy();
    };
  }, [destroy, isActive, imageUrl, viewportRef]);

  useEffect(() => {
    return () => {
      destroy();
    };
  }, [destroy]);

  return {
    error,
    isLoading,
    screenToHotspotCoords,
    screenToView,
    setView,
    zoomBy,
  };
}
