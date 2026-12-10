'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Camera,
  CheckCircle2,
  MapPin,
  Radio,
  Send,
  Sparkles,
  Sun,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import { ClientSectionView } from '@/components/workspace/ClientSectionView';
import type {
  CameraPresetKey,
  SpatialLightingMode,
  SpatialRenderMode,
} from '@/components/landing/ArchitecturalSpatialCanvas';
import { useAppStore } from '@/lib/store';
import { createClient, isSupabaseBrowserAuthReady } from '@/lib/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';

const ArchitecturalSpatialCanvas = dynamic(
  () => import('@/components/landing/ArchitecturalSpatialCanvas'),
  { ssr: false }
);

interface SpatialRevisionNote {
  id: string;
  author: string;
  note: string;
  coords: [number, number, number];
  screenPos: { xPct: number; yPct: number };
  viewPreset: CameraPresetKey;
  createdAt: string;
  resolved?: boolean;
}

const PRESET_VIEWS: { key: CameraPresetKey; label: string; coords: [number, number, number] }[] = [
  { key: 'hero', label: 'South Facade', coords: [14.2, 6.5, 18.0] },
  { key: 'cantilever', label: 'Cantilever Terrace', coords: [6.8, 9.2, 11.4] },
  { key: 'aerial', label: 'Masterplan Aerial', coords: [22.5, 24.0, 26.0] },
  { key: 'living', label: 'Penthouse Atrium', coords: [2.4, 4.1, 5.8] },
  { key: 'suite', label: 'Skyline Lounge', coords: [-4.6, 7.8, 8.2] },
];

const INITIAL_NOTES: SpatialRevisionNote[] = [
  {
    id: 'pin-101',
    author: 'Elena Vance (Lead Architect)',
    note: 'Soften warm grazing LED along travertine soffit by 15%.',
    coords: [6.84, 9.15, 11.42],
    screenPos: { xPct: 38, yPct: 44 },
    viewPreset: 'cantilever',
    createdAt: '10:14 AM',
  },
  {
    id: 'pin-102',
    author: 'Marcus Chen (VizTR Director)',
    note: 'Verified infinity pool water caustics and dusk reflection.',
    coords: [14.18, 2.4, 17.95],
    screenPos: { xPct: 64, yPct: 62 },
    viewPreset: 'hero',
    createdAt: '10:22 AM',
    resolved: true,
  },
];

const STORAGE_KEY = 'viztr-spatial-revision-notes-v1';

export default function ClientMeetingsPage() {
  const { showToast } = useAppStore();
  const channelRef = useRef<BroadcastChannel | null>(null);
  const realtimeRef = useRef<RealtimeChannel | null>(null);

  const [followPresenter, setFollowPresenter] = useState(true);
  const [isPresenter, setIsPresenter] = useState(true);
  const [syncTransport, setSyncTransport] = useState<'supabase' | 'local'>('local');
  const [participantCount, setParticipantCount] = useState(1);
  const [activePreset, setActivePreset] = useState<CameraPresetKey>('hero');
  const [lightingMode, setLightingMode] = useState<SpatialLightingMode>('twilight');
  const [renderMode, setRenderMode] = useState<SpatialRenderMode>('architectural');
  const [pinModeActive, setPinModeActive] = useState(false);

  const [pendingPin, setPendingPin] = useState<{
    xPct: number;
    yPct: number;
    coords: [number, number, number];
  } | null>(null);
  const [draftNoteText, setDraftNoteText] = useState('');
  const [notes, setNotes] = useState<SpatialRevisionNote[]>(INITIAL_NOTES);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setNotes(parsed);
        }
      }
    } catch {
      // Ignore storage read errors
    }

    let sbChannel: RealtimeChannel | null = null;
    if (isSupabaseBrowserAuthReady()) {
      try {
        const supabase = createClient();
        sbChannel = supabase.channel('viztr-spatial-walkthrough:VZT-2026-041', {
          config: { presence: { key: `viewer-${Math.random().toString(36).slice(2, 7)}` } },
        });
        sbChannel
          .on('presence', { event: 'sync' }, () => {
            const state = sbChannel?.presenceState() || {};
            setParticipantCount(Math.max(1, Object.keys(state).length));
          })
          .on('broadcast', { event: 'CAMERA_SYNC' }, ({ payload }) => {
            if (!followPresenter || isPresenter || !payload) return;
            if (payload.preset) setActivePreset(payload.preset);
            if (payload.lighting) setLightingMode(payload.lighting);
            if (payload.renderMode) setRenderMode(payload.renderMode);
          })
          .on('broadcast', { event: 'NEW_PIN' }, ({ payload }) => {
            if (!payload?.pin) return;
            setNotes((prev) =>
              prev.some((n) => n.id === payload.pin.id) ? prev : [payload.pin, ...prev]
            );
          })
          .subscribe(async (status) => {
            if (status === 'SUBSCRIBED') {
              setSyncTransport('supabase');
              await sbChannel?.track({
                role: isPresenter ? 'presenter' : 'reviewer',
                onlineAt: new Date().toISOString(),
              });
            }
          });
        realtimeRef.current = sbChannel;
      } catch {
        setSyncTransport('local');
      }
    }

    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('viztr-spatial-walkthrough');
      channelRef.current = ch;
      ch.onmessage = (event) => {
        const msg = event.data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'CAMERA_SYNC' && followPresenter && !isPresenter) {
          if (msg.preset) setActivePreset(msg.preset);
          if (msg.lighting) setLightingMode(msg.lighting);
          if (msg.renderMode) setRenderMode(msg.renderMode);
        }
        if (msg.type === 'NEW_PIN' && msg.pin) {
          setNotes((prev) => {
            if (prev.some((n) => n.id === msg.pin.id)) return prev;
            return [msg.pin, ...prev];
          });
        }
      };
      return () => {
        ch.close();
        if (sbChannel) void sbChannel.unsubscribe();
      };
    }
    return () => {
      if (sbChannel) void sbChannel.unsubscribe();
    };
  }, [followPresenter, isPresenter]);

  const persistNotes = (next: SpatialRevisionNote[]) => {
    setNotes(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const broadcastView = (
    preset: CameraPresetKey,
    lighting: SpatialLightingMode,
    mode: SpatialRenderMode
  ) => {
    if (!isPresenter) return;
    const payload = { preset, lighting, renderMode: mode };
    channelRef.current?.postMessage({ type: 'CAMERA_SYNC', ...payload });
    void realtimeRef.current?.send({
      type: 'broadcast',
      event: 'CAMERA_SYNC',
      payload,
    });
  };

  const handleSelectPreset = (preset: CameraPresetKey) => {
    setActivePreset(preset);
    broadcastView(preset, lightingMode, renderMode);
  };

  const handleCycleLighting = () => {
    const order: SpatialLightingMode[] = ['twilight', 'golden', 'clay'];
    const next = order[(order.indexOf(lightingMode) + 1) % order.length];
    setLightingMode(next);
    broadcastView(activePreset, next, renderMode);
  };

  const handleViewportPinClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pinModeActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10;
    const yPct = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;
    const base = PRESET_VIEWS.find((v) => v.key === activePreset)?.coords || [10, 6, 14];
    const coords: [number, number, number] = [
      Number((base[0] + (xPct - 50) * 0.14).toFixed(2)),
      Number(Math.max(0.5, base[1] + (50 - yPct) * 0.12).toFixed(2)),
      Number((base[2] + (xPct - 50) * 0.08).toFixed(2)),
    ];
    setPendingPin({ xPct, yPct, coords });
  };

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingPin || !draftNoteText.trim()) return;
    const newNote: SpatialRevisionNote = {
      id: `pin-${Date.now()}`,
      author: isPresenter ? 'Studio Presenter (You)' : 'Client Reviewer',
      note: draftNoteText.trim(),
      coords: pendingPin.coords,
      screenPos: { xPct: pendingPin.xPct, yPct: pendingPin.yPct },
      viewPreset: activePreset,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const next = [newNote, ...notes];
    persistNotes(next);
    channelRef.current?.postMessage({ type: 'NEW_PIN', pin: newNote });
    void realtimeRef.current?.send({
      type: 'broadcast',
      event: 'NEW_PIN',
      payload: { pin: newNote },
    });
    setDraftNoteText('');
    setPendingPin(null);
    setPinModeActive(false);
    showToast(
      `Spatial pin logged at [${newNote.coords.join(', ')}]`,
      'success'
    );
  };

  const toggleResolveNote = (id: string) => {
    persistNotes(notes.map((n) => (n.id === id ? { ...n, resolved: !n.resolved } : n)));
  };

  const removeNote = (id: string) => {
    persistNotes(notes.filter((n) => n.id !== id));
  };

  return (
    <div className="space-y-8">
      {/* Shared 3D Spatial Co-Walkthrough Room */}
      <section className="rounded-2xl border border-white/10 bg-[#0d1424]/90 backdrop-blur-md overflow-hidden shadow-2xl">
        {/* Room Header */}
        <div className="px-5 py-4 border-b border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-[#63D7E8]">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>LIVE SPATIAL CO-WALKTHROUGH ROOM · VZT-2026-041</span>
            </div>
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Video className="w-5 h-5 text-[#63D7E8]" />
              <span>Synchronized 3D Architectural Review</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs text-[#D5DDE3]">
              <Users className="w-3.5 h-3.5 text-[#63D7E8]" />
              <span>
                {participantCount} {participantCount === 1 ? 'Participant' : 'Participants'} ·{' '}
                {syncTransport === 'supabase' ? 'Supabase Realtime' : 'Local Sync'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsPresenter((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                isPresenter
                  ? 'bg-cyan-500/20 text-[#63D7E8] border-cyan-400/50'
                  : 'bg-[#090d16] text-[#929BA4] border-white/10 hover:text-white'
              }`}
            >
              {isPresenter ? 'Role: Presenter (Broadcasting)' : 'Role: Reviewer'}
            </button>

            <button
              type="button"
              onClick={() => setFollowPresenter((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                followPresenter
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-[#090d16] text-[#929BA4] border-white/10 hover:text-white'
              }`}
            >
              {followPresenter ? 'Follow Presenter: ON' : 'Follow Presenter: OFF'}
            </button>

            <button
              type="button"
              onClick={() => {
                setPinModeActive((v) => !v);
                setPendingPin(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                pinModeActive
                  ? 'bg-[#63D7E8] text-[#090d16]'
                  : 'bg-white/10 text-white hover:bg-white/15 border border-white/10'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{pinModeActive ? 'Click 3D Scene to Pin...' : 'Drop Spatial Pin'}</span>
            </button>
          </div>
        </div>

        {/* Split Viewport + Revision Notes Log */}
        <div className="grid grid-cols-1 xl:grid-cols-12">
          {/* 3D Canvas Area */}
          <div className="xl:col-span-8 relative bg-[#090d16] min-h-[460px] border-b xl:border-b-0 xl:border-r border-white/10">
            <ArchitecturalSpatialCanvas
              key={`${activePreset}-${lightingMode}-${renderMode}`}
              compact
              initialMode={lightingMode}
              renderMode={renderMode}
              hideInternalDock
              fallbackImage="/images/viztr/xr-webxr.jpg"
              title="Azure Horizon Penthouse — Co-Walkthrough"
            />

            {/* Click-to-Pin Overlay when Pin Mode is Active */}
            {pinModeActive && (
              <div
                onClick={handleViewportPinClick}
                className="absolute inset-0 z-20 cursor-crosshair bg-cyan-500/5 border-2 border-dashed border-[#63D7E8]/60 flex items-start justify-center pt-4"
              >
                <span className="px-3 py-1 rounded-full bg-[#090d16]/90 border border-[#63D7E8]/50 text-xs font-mono text-[#63D7E8]">
                  Click anywhere on the viewport to stamp [x, y, z] revision coordinates
                </span>
              </div>
            )}

            {/* Existing Spatial Pins Overlay */}
            <div className="absolute inset-0 pointer-events-none z-10">
              {notes.map((item, idx) => (
                <div
                  key={item.id}
                  style={{ left: `${item.screenPos.xPct}%`, top: `${item.screenPos.yPct}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto group"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectPreset(item.viewPreset)}
                    title={`${item.author}: ${item.note}`}
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-mono font-bold shadow-lg border transition-transform group-hover:scale-110 cursor-pointer ${
                      item.resolved
                        ? 'bg-emerald-500/90 text-[#090d16] border-emerald-200'
                        : 'bg-[#63D7E8] text-[#090d16] border-white'
                    }`}
                  >
                    {idx + 1}
                  </button>
                </div>
              ))}

              {pendingPin && (
                <div
                  style={{ left: `${pendingPin.xPct}%`, top: `${pendingPin.yPct}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-auto"
                >
                  <div className="w-4 h-4 rounded-full bg-[#63D7E8] ring-4 ring-[#63D7E8]/30 animate-ping" />
                </div>
              )}
            </div>

            {/* Bottom Camera & Lighting Sync Bar */}
            <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#090d16]/85 backdrop-blur-md border border-white/10">
              <div className="flex flex-wrap items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-[#63D7E8] mr-1" />
                {PRESET_VIEWS.map((view) => (
                  <button
                    key={view.key}
                    type="button"
                    onClick={() => handleSelectPreset(view.key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      activePreset === view.key
                        ? 'bg-[#63D7E8] text-[#090d16] font-semibold'
                        : 'bg-white/5 text-[#D5DDE3] hover:bg-white/10'
                    }`}
                  >
                    {view.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleCycleLighting}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-mono text-cyan-300 border border-white/10 cursor-pointer"
              >
                <Sun className="w-3 h-3" />
                <span>Lighting: {lightingMode}</span>
              </button>
            </div>
          </div>

          {/* Right Spatial Revision Log */}
          <div className="xl:col-span-4 p-5 flex flex-col justify-between gap-4 bg-[#0d1424]/95">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>Spatial Revision Notes ({notes.length})</span>
                </h3>
                <span className="text-[11px] font-mono text-[#929BA4]">[x, y, z] Stamped</span>
              </div>

              {pendingPin && (
                <form
                  onSubmit={handleSavePin}
                  className="p-3.5 rounded-xl bg-[#090d16] border border-[#63D7E8]/50 space-y-2.5"
                >
                  <div className="text-[11px] font-mono text-[#63D7E8]">
                    New Pin @ [{pendingPin.coords.join(', ')}]
                  </div>
                  <textarea
                    rows={2}
                    autoFocus
                    value={draftNoteText}
                    onChange={(e) => setDraftNoteText(e.target.value)}
                    placeholder="Describe lighting, material, or camera note..."
                    className="w-full px-3 py-2 rounded-lg bg-[#0d1424] border border-white/10 text-xs text-white focus:outline-none focus:border-[#63D7E8]"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPendingPin(null);
                        setPinModeActive(false);
                      }}
                      className="px-2.5 py-1 rounded-lg text-xs text-[#929BA4] hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#63D7E8] text-[#090d16] text-xs font-bold cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      <span>Save Pin</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {notes.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-xl border transition-colors ${
                      item.resolved
                        ? 'bg-[#090d16]/50 border-emerald-500/20 opacity-75'
                        : 'bg-[#090d16] border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                        <span className="w-5 h-5 rounded-full bg-[#63D7E8]/20 text-[#63D7E8] font-mono text-[10px] flex items-center justify-center">
                          {idx + 1}
                        </span>
                        {item.author}
                      </span>
                      <span className="text-[10px] font-mono text-[#929BA4]">{item.createdAt}</span>
                    </div>

                    <p className="mt-1.5 text-xs text-[#D5DDE3] leading-relaxed">{item.note}</p>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded">
                        [{item.coords.join(', ')}] · {item.viewPreset}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleResolveNote(item.id)}
                          title={item.resolved ? 'Reopen note' : 'Mark resolved'}
                          className="p-1 rounded hover:bg-white/10 text-emerald-400 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeNote(item.id)}
                          title="Delete pin"
                          className="p-1 rounded hover:bg-white/10 text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Scheduled Reviews & Recordings */}
      <ClientSectionView section="meetings" />
    </div>
  );
}
