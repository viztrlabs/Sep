'use client';

import React, { useEffect, useState } from 'react';
import { Compass, Layers, MapPin, Upload, X } from 'lucide-react';
import { useTourStore } from '@/lib/tourClientStore';
import { getViewportView } from '@/lib/tour-builder/viewportView';
import { uploadPanoramaFile } from '@/lib/tour-builder/media-upload';
import { tourToast as toast } from '@/lib/tourToast';

interface FloorplanMarker {
  id: string;
  sceneId: string;
  xPct: number;
  yPct: number;
}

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
  const [floorplanUrl, setFloorplanUrl] = useState('/images/viztr/hero-pavilion.jpg');
  const [scale, setScale] = useState(100);
  const [opacity, setOpacity] = useState(85);
  const [activeGroup, setActiveGroup] = useState<
    'Draw' | 'Edit' | 'Assist' | 'History' | 'View' | 'Actions'
  >('Draw');
  const [markers, setMarkers] = useState<FloorplanMarker[]>([
    { id: 'm1', sceneId: scenes[0]?.id || '', xPct: 35, yPct: 45 },
    { id: 'm2', sceneId: scenes[1]?.id || scenes[0]?.id || '', xPct: 62, yPct: 58 },
  ]);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const [yawDeg, setYawDeg] = useState(0);

  const [mapStyle, setMapStyle] = useState<'Map' | 'Satellite' | 'Terrain'>('Satellite');
  const [gps, setGps] = useState({ lat: '25.1972', lng: '55.2744', elevation: '42m' });

  useEffect(() => {
    let raf = 0;
    const syncRadar = () => {
      const view = getViewportView();
      setYawDeg((view.yaw * 180) / Math.PI);
      raf = requestAnimationFrame(syncRadar);
    };
    raf = requestAnimationFrame(syncRadar);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedMarkerId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleUploadFloorplan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadPanoramaFile(file);
      setFloorplanUrl(url);
      toast.success('Floorplan uploaded to media library.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Floorplan upload failed');
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (activeGroup !== 'Draw') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const yPct = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    const id = `m_${Date.now().toString(36)}`;
    setMarkers((prev) => [
      ...prev,
      { id, sceneId: selectedRoomId || scenes[0]?.id || '', xPct, yPct },
    ]);
    setSelectedMarkerId(id);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-5xl rounded-2xl border border-white/15 bg-[#0d1424] text-[#F3F0E9] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header & Toolbar */}
        <div className="px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <Layers className="w-4 h-4 text-[#63D7E8]" />
            <span>Phase 7 · 2D Floorplan Editor &amp; Live Radar Cone</span>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(['Draw', 'Edit', 'Assist', 'History', 'View', 'Actions'] as const).map((g) => (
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
                {g}
              </button>
            ))}
          </div>

          <button type="button" onClick={onClose} className="p-1 text-[#929BA4] hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-y-auto">
          {/* Interactive Floorplan Canvas */}
          <div className="lg:col-span-8 p-4 bg-[#090d16] flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#929BA4]">
              <span>12 walls · {scenes.length} rooms · {markers.length} markers</span>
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
              onClick={handleCanvasClick}
              className="relative flex-1 min-h-[360px] rounded-xl border border-white/10 bg-[#131314] overflow-hidden cursor-crosshair"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={floorplanUrl}
                alt="2D Floorplan"
                style={{ opacity: opacity / 100, transform: `scale(${scale / 100})` }}
                className="w-full h-full object-contain pointer-events-none transition-transform"
              />

              {markers.map((m) => {
                const isActive = m.sceneId === selectedRoomId || m.id === selectedMarkerId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedMarkerId(m.id);
                      if (m.sceneId) onSelectRoom(m.sceneId);
                    }}
                    style={{ left: `${m.xPct}%`, top: `${m.yPct}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    {isActive && (
                      <div
                        style={{ transform: `rotate(${yawDeg}deg)` }}
                        className="absolute -inset-6 pointer-events-none flex items-start justify-center"
                      >
                        <div className="w-0 h-0 border-l-[14px] border-l-transparent border-r-[14px] border-r-transparent border-b-[28px] border-b-[#63D7E8]/45" />
                      </div>
                    )}
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                        isActive
                          ? 'bg-[#63D7E8] border-white text-[#090d16]'
                          : 'bg-[#090d16] border-[#63D7E8] text-[#63D7E8]'
                      }`}
                    >
                      <MapPin className="w-3 h-3" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Controls & Google Map Sync */}
          <div className="lg:col-span-4 p-4 border-l border-white/10 space-y-4 text-xs">
            <div className="space-y-2">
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

            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8] flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" />
                <span>Google Map &amp; GSV Sync</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['Map', 'Satellite', 'Terrain'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setMapStyle(st)}
                    className={`py-1 rounded border text-[10px] font-mono cursor-pointer ${
                      mapStyle === st
                        ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
                        : 'bg-[#090d16] text-[#D5DDE3] border-white/10'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <input
                  type="text"
                  value={gps.lat}
                  onChange={(e) => setGps({ ...gps, lat: e.target.value })}
                  placeholder="Lat"
                  className="px-2 py-1 rounded bg-[#090d16] border border-white/10 font-mono text-white"
                />
                <input
                  type="text"
                  value={gps.lng}
                  onChange={(e) => setGps({ ...gps, lng: e.target.value })}
                  placeholder="Lng"
                  className="px-2 py-1 rounded bg-[#090d16] border border-white/10 font-mono text-white"
                />
                <input
                  type="text"
                  value={gps.elevation}
                  onChange={(e) => setGps({ ...gps, elevation: e.target.value })}
                  placeholder="Elev"
                  className="px-2 py-1 rounded bg-[#090d16] border border-white/10 font-mono text-white"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
