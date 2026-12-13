'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Layers, MapPin, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { useTourStore } from '@/lib/tourClientStore';
import { getViewportView } from '@/lib/tour-builder/viewportView';
import { uploadPanoramaFile } from '@/lib/tour-builder/media-upload';
import { tourToast as toast } from '@/lib/tourToast';

export function Phase7FloorplanModal({
  selectedRoomId,
  onSelectRoom,
  onClose,
}: {
  selectedRoomId: string;
  onSelectRoom: (id: string) => void;
  onClose: () => void;
}) {
  const scenes = useTourStore((s) => s.scenes);
  const updateScene = useTourStore((s) => s.updateScene);
  const tourSettings = useTourStore((s) => s.tourSettings);
  const updateTourSettings = useTourStore((s) => s.updateTourSettings);

  const floorplanUrl = tourSettings.floorplanImageUrl || '/images/viztr/hero-pavilion.jpg';
  const [scale, setScale] = useState(100);
  const [opacity, setOpacity] = useState(85);
  const [activeGroup, setActiveGroup] = useState<'Draw' | 'Edit' | 'View'>('Draw');
  const [syncCameraView, setSyncCameraView] = useState(true);
  const [targetRoomId, setTargetRoomId] = useState<string>(selectedRoomId || scenes[0]?.id || '');
  const [yawDeg, setYawDeg] = useState(0);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [draggingPinRoomId, setDraggingPinRoomId] = useState<string | null>(null);
  const [rotatingPinRoomId, setRotatingPinRoomId] = useState<string | null>(null);

  const activeScene = useMemo(
    () => scenes.find((s) => s.id === (targetRoomId || selectedRoomId)) || scenes[0] || null,
    [scenes, targetRoomId, selectedRoomId]
  );

  // Sync live 360 panorama yaw -> 2D floorplan FOV cone
  useEffect(() => {
    if (!syncCameraView) return;
    let raf = 0;
    const syncRadar = () => {
      const view = getViewportView();
      setYawDeg((view.yaw * 180) / Math.PI);
      raf = requestAnimationFrame(syncRadar);
    };
    raf = requestAnimationFrame(syncRadar);
    return () => cancelAnimationFrame(raf);
  }, [syncCameraView]);

  const deletePinForRoom = useCallback(
    (roomId: string) => {
      updateScene(roomId, {
        floorplanPin: undefined,
        position: undefined,
      });
      toast.info('Removed pin from 2D floorplan (panorama kept).');
    },
    [updateScene]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDraggingPinRoomId(null);
        setRotatingPinRoomId(null);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && activeScene?.floorplanPin) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        deletePinForRoom(activeScene.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeScene, deletePinForRoom]);

  const handleUploadFloorplan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadPanoramaFile(file, { folder: 'floorplans' });
      const finalUrl = res.url || URL.createObjectURL(file);
      updateTourSettings({ floorplanImageUrl: finalUrl });
      toast.success('Floorplan uploaded and linked to tour.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Floorplan upload failed');
    }
  };

  const getRelativePct = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { fx: 50, fy: 50 };
    const fx = Math.max(4, Math.min(96, Math.round(((clientX - rect.left) / rect.width) * 1000) / 10));
    const fy = Math.max(4, Math.min(96, Math.round(((clientY - rect.top) / rect.height) * 1000) / 10));
    return { fx, fy };
  };

  const dispatchCameraYaw = useCallback(
    (northOffsetDeg: number) => {
      if (!syncCameraView || typeof window === 'undefined') return;
      const targetYawRad = (-northOffsetDeg * Math.PI) / 180;
      window.dispatchEvent(
        new CustomEvent('viztr:look-to', {
          detail: { yaw: targetYawRad, pitch: 0 },
        })
      );
    },
    [syncCameraView]
  );

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (draggingPinRoomId || rotatingPinRoomId) return;
    if (activeGroup !== 'Draw') return;
    const roomToPlace = activeScene?.id || selectedRoomId || scenes[0]?.id;
    if (!roomToPlace) return;
    const { fx, fy } = getRelativePct(e.clientX, e.clientY);
    updateScene(roomToPlace, {
      floorplanPin: { fx, fy },
      position: { x: fx, y: fy },
    });
    setTargetRoomId(roomToPlace);
    onSelectRoom(roomToPlace);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingPinRoomId) {
      const { fx, fy } = getRelativePct(e.clientX, e.clientY);
      updateScene(draggingPinRoomId, {
        floorplanPin: { fx, fy },
        position: { x: fx, y: fy },
      });
      return;
    }

    if (rotatingPinRoomId) {
      const scene = scenes.find((s) => s.id === rotatingPinRoomId);
      const pin = scene?.floorplanPin;
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!scene || !pin || !rect) return;
      const pinPxX = rect.left + (pin.fx / 100) * rect.width;
      const pinPxY = rect.top + (pin.fy / 100) * rect.height;
      const dx = e.clientX - pinPxX;
      const dy = e.clientY - pinPxY;
      // 0 deg = North (up: dx=0, dy<0)
      let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      const rounded = Math.round(deg);
      updateScene(rotatingPinRoomId, { northOffset: rounded });
      dispatchCameraYaw(rounded);
    }
  };

  const stopPointerActions = () => {
    setDraggingPinRoomId(null);
    setRotatingPinRoomId(null);
  };

  const pinnedScenes = useMemo(
    () =>
      scenes.filter(
        (s) =>
          (s.floorplanPin && Number.isFinite(s.floorplanPin.fx) && Number.isFinite(s.floorplanPin.fy)) ||
          (s.position && Number.isFinite(s.position.x) && Number.isFinite(s.position.y))
      ),
    [scenes]
  );

  const activeNorthOffset = activeScene?.northOffset || 0;
  const activeFov = Math.max(35, Math.min(120, activeScene?.initialFov || 75));

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-5xl rounded-2xl border border-white/15 bg-[#0d1424] text-[#F3F0E9] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header & Toolbar */}
        <div className="px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <Layers className="w-4 h-4 text-[#63D7E8]" />
            <span>Phase 7 · 2D Floorplan Editor &amp; Live Radar Cone</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['Draw', 'Edit', 'View'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setActiveGroup(g)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono cursor-pointer ${
                  activeGroup === g
                    ? 'bg-[#63D7E8] text-[#090d16] font-bold'
                    : 'bg-[#090d16] text-[#D5DDE3] border border-white/10'
                }`}
              >
                {g === 'Draw' ? 'Place Pin' : g === 'Edit' ? 'Drag / Rotate' : 'Preview'}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setSyncCameraView((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono border cursor-pointer ${
                syncCameraView
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                  : 'bg-[#090d16] border-white/10 text-zinc-400'
              }`}
              title="Two-way sync between 360 panorama camera and 2D floorplan FOV cone"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Sync Camera View: {syncCameraView ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          <button type="button" onClick={onClose} className="p-1 text-[#929BA4] hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-y-auto">
          {/* Interactive Floorplan Canvas */}
          <div className="lg:col-span-8 p-4 bg-[#090d16] flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#929BA4]">
              <span>
                {pinnedScenes.length} / {scenes.length} rooms pinned · Click to place, drag to move, drag tip to rotate
              </span>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#131314] border border-white/10 text-[#63D7E8] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Floorplan (.jpg/.png/.svg)</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.svg,image/*"
                  onChange={handleUploadFloorplan}
                  className="hidden"
                />
              </label>
            </div>

            <div
              ref={canvasRef}
              onClick={handleCanvasClick}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={stopPointerActions}
              onPointerLeave={stopPointerActions}
              className={`relative flex-1 min-h-[380px] rounded-xl border border-white/10 bg-[#131314] overflow-hidden select-none ${
                activeGroup === 'Draw' ? 'cursor-crosshair' : 'cursor-default'
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={floorplanUrl}
                alt="2D Floorplan"
                style={{ opacity: opacity / 100, transform: `scale(${scale / 100})` }}
                className="w-full h-full object-contain pointer-events-none transition-transform"
              />

              {pinnedScenes.map((s) => {
                const fx = s.floorplanPin?.fx ?? s.position?.x ?? 50;
                const fy = s.floorplanPin?.fy ?? s.position?.y ?? 50;
                const isActive = s.id === activeScene?.id;
                const pinHeading = (s.northOffset || 0) + (isActive && syncCameraView ? yawDeg : 0);
                const fovHalfRad = ((Math.max(35, Math.min(120, s.initialFov || 75)) / 2) * Math.PI) / 180;
                const coneR = 36;
                const cx = Math.sin(fovHalfRad) * coneR;
                const cy = -Math.cos(fovHalfRad) * coneR;

                return (
                  <div
                    key={s.id}
                    style={{ left: `${fx}%`, top: `${fy}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                    onClick={(e) => {
                      e.stopPropagation();
                      setTargetRoomId(s.id);
                      onSelectRoom(s.id);
                    }}
                  >
                    {/* Live FOV Cone + Rotation Handle */}
                    {isActive && (
                      <div
                        style={{ transform: `rotate(${pinHeading}deg)` }}
                        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 pointer-events-none"
                      >
                        <svg viewBox="-48 -48 96 96" className="w-full h-full overflow-visible">
                          <path
                            d={`M 0 0 L ${-cx.toFixed(1)} ${cy.toFixed(1)} A ${coneR} ${coneR} 0 0 1 ${cx.toFixed(1)} ${cy.toFixed(1)} Z`}
                            fill="rgba(99, 215, 232, 0.28)"
                            stroke="rgba(99, 215, 232, 0.8)"
                            strokeWidth="1.2"
                          />
                          {/* Draggable Rotation Handle */}
                          <circle
                            cx="0"
                            cy={-coneR}
                            r="5"
                            fill="#f59e0b"
                            stroke="#ffffff"
                            strokeWidth="1.5"
                            className="pointer-events-auto cursor-grab active:cursor-grabbing"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setRotatingPinRoomId(s.id);
                            }}
                          />
                        </svg>
                      </div>
                    )}

                    {/* Draggable Room Pin */}
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setTargetRoomId(s.id);
                        onSelectRoom(s.id);
                        setDraggingPinRoomId(s.id);
                      }}
                      title={`${s.name} (${fx}%, ${fy}%) — Drag to move`}
                      className={`relative z-10 w-6 h-6 rounded-full border-2 flex items-center justify-center shadow-lg transition-transform ${
                        isActive
                          ? 'bg-[#63D7E8] border-white text-[#090d16] scale-110 cursor-grab active:cursor-grabbing'
                          : 'bg-[#090d16] border-[#63D7E8] text-[#63D7E8] hover:scale-105 cursor-grab'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5" />
                    </button>
                    <div className="mt-1 px-1.5 py-0.5 rounded bg-[#090d16]/85 border border-white/10 text-[9px] font-mono text-white whitespace-nowrap text-center pointer-events-none">
                      {s.name}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Controls & Pin Heading Calibration */}
          <div className="lg:col-span-4 p-4 border-l border-white/10 space-y-4 text-xs overflow-y-auto">
            <div className="space-y-2.5">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8]">
                Active Room Pin
              </div>
              <select
                value={activeScene?.id || ''}
                onChange={(e) => {
                  setTargetRoomId(e.target.value);
                  onSelectRoom(e.target.value);
                }}
                className="w-full px-2.5 py-1.5 rounded bg-[#090d16] border border-white/15 font-mono text-white"
              >
                {scenes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.floorplanPin ? '(Pinned)' : '(Unpinned)'}
                  </option>
                ))}
              </select>

              {activeScene && (
                <div className="space-y-2.5 p-3 rounded-xl bg-[#090d16] border border-white/10">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#929BA4]">
                    <span>Heading / North Offset</span>
                    <span className="text-[#63D7E8] font-bold">{Math.round(activeNorthOffset)}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={Math.round(activeNorthOffset)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateScene(activeScene.id, { northOffset: val });
                      dispatchCameraYaw(val);
                    }}
                    className="w-full accent-[#63D7E8]"
                  />

                  <div className="flex items-center justify-between text-[11px] font-mono text-[#929BA4]">
                    <span>FOV Cone Angle</span>
                    <span className="text-white">{Math.round(activeFov)}°</span>
                  </div>
                  <input
                    type="range"
                    min={35}
                    max={120}
                    value={Math.round(activeFov)}
                    onChange={(e) => updateScene(activeScene.id, { initialFov: Number(e.target.value) })}
                    className="w-full accent-[#63D7E8]"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      const calibrated = (((-yawDeg) % 360) + 360) % 360;
                      updateScene(activeScene.id, { northOffset: Math.round(calibrated) });
                      toast.success(`Calibrated ${activeScene.name} heading to ${Math.round(calibrated)}°`);
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-[#63D7E8]/15 border border-[#63D7E8]/40 text-[#63D7E8] hover:bg-[#63D7E8]/25 font-mono text-[10px] cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>Set Current View as Pin Heading</span>
                  </button>

                  {activeScene.floorplanPin && (
                    <button
                      type="button"
                      onClick={() => deletePinForRoom(activeScene.id)}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 hover:bg-rose-500/25 font-mono text-[10px] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Pin from Floorplan</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8]">
                Floorplan Calibration
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] text-[#929BA4]">Scale ({scale}%)</span>
                <input
                  type="range"
                  min={50}
                  max={150}
                  value={scale}
                  onChange={(e) => setScale(Number(e.target.value))}
                  className="w-full accent-[#63D7E8]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-[#929BA4]">Opacity ({opacity}%)</span>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))}
                  className="w-full accent-[#63D7E8]"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
