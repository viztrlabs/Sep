'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import HotspotStyleTabs from '@/components/editor/HotspotStyleTabs';
import OrientationBar from '@/components/editor/OrientationBar';
import { notifyEditorSave } from '@/lib/editor-sync';
// Code-split heavy tab panels to keep initial bundle small.
const SceneConfigPanel = dynamic(
  () => import('@/components/editor/SceneConfigPanel'),
  { ssr: false, loading: () => <div className="p-3 text-[10px] font-mono text-[#71717A]">Loading scene…</div> },
);
const ViewConstraintsPanel = dynamic(
  () => import('@/components/editor/ViewConstraintsPanel'),
  { ssr: false },
);
const DesignTabPanel = dynamic(
  () => import('@/components/editor/DesignTabPanel'),
  { ssr: false, loading: () => <div className="p-4 text-[10px] font-mono text-[#71717A]">Loading design…</div> },
);
const ComponentStylesPanel = dynamic(
  () => import('@/components/editor/ComponentStylesPanel'),
  { ssr: false },
);
const FloorplanManager = dynamic(
  () => import('@/components/editor/FloorplanManager'),
  { ssr: false, loading: () => <div className="p-4 text-[10px] font-mono text-[#71717A]">Loading floorplan…</div> },
);
const MapManager = dynamic(
  () => import('@/components/editor/MapManager'),
  { ssr: false },
);
const CanvasTab = dynamic(
  () => import('@/components/editor/CanvasTab'),
  { ssr: false, loading: () => <div className="p-4 text-[10px] font-mono text-[#71717A]">Loading canvas…</div> },
);
const CtaControlBarPanel = dynamic(
  () => import('@/components/editor/CtaControlBarPanel'),
  { ssr: false },
);
const MarketingPanel = dynamic(
  () => import('@/components/editor/MarketingPanel'),
  { ssr: false, loading: () => <div className="p-4 text-[10px] font-mono text-[#71717A]">Loading marketing…</div> },
);
const ContentSettingsPanel = dynamic(
  () => import('@/components/editor/ContentSettingsPanel'),
  { ssr: false },
);
const AlignmentPanel = dynamic(
  () => import('@/components/editor/alignment/AlignmentPanel'),
  { ssr: false, loading: () => <div className="p-4 text-[10px] font-mono text-[#71717A]">Loading alignment…</div> },
);
import { EditorHeader } from '@/components/editor/shell/EditorHeader';
import { EditorBottomBar } from '@/components/editor/shell/EditorBottomBar';
import { SectionTabs } from '@/components/editor/shell/SectionTabs';
import { NodeListSidebar } from '@/components/editor/shell/NodeListSidebar';
import { EditorRightSidebar } from '@/components/editor/shell/EditorRightSidebar';
import { EditorValidationPanel } from '@/components/editor/EditorValidationPanel';
import PanoramaPreview from '@/components/editor/PanoramaPreview';
import ImportPreviewModal from '@/components/editor/ImportPreviewModal';
import { GalleryHotspotPanel } from '@/components/editor/GalleryHotspotPanel';
import SceneGalaxy from '@/components/xr/SceneGalaxy';
import { buildTourManifest } from '@/lib/tourManifest';
import {
  useEditorStore,
  type SectionTab,
} from '@/lib/editorStore';
import { useHistoryState } from '@/lib/useHistoryState';
import { useEngineStore } from '@/lib/editor/engineStore';
import type { SpatialAlignment, AlignmentMarker } from '@/lib/3d/bridge/types';
import { analyzeZip, importTourFromZip } from '@/lib/marzipano/importer';
import { exportTourToZip, makeExportFilename } from '@/lib/marzipano/exporter';
import type { ImportAnalysis } from '@/lib/marzipano/importer';
import { useAppStore } from '@/lib/store';
import { VTED_CONTROL_BAR_DEFAULTS } from '@/lib/vted-types';
import {
  Save,
  Plus,
  MapPin,
  DoorOpen,
  Loader2,
  CheckCircle2,
  PanelLeftOpen,
  PanelRightOpen,
  Info,
  FilePlus,
  Upload,
  FolderUp,
  Compass,
  Link as LinkIcon,
  Copy,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import EditorContextMenu, { type ContextMenuItem } from '@/components/editor/EditorContextMenu';
import { serializeTourForExperienceConfig } from '@/lib/marzipano/tour-config-serializer';
import { tourRoomToScene } from '@/lib/tourRoomToScene';
import { resolveExperienceId } from '@/lib/experienceResolver';

// The XR viewer used in preview mode. It takes an XRScene built from the
// currently selected room (see `tourRoomToScene`) — NOT the old room/yaw/
// pitch/onMove signature, which was never wired up.
const MarzipanoViewer = dynamic(
  () => import('@/components/xr/MarzipanoViewer'),
  { ssr: false },
);

type HotspotColor = 'rose' | 'emerald' | 'cyan' | 'amber' | 'violet' | 'blue';
type HotspotCategory =
  | 'material'
  | 'furniture'
  | 'spatial'
  | 'lighting'
  | 'architecture'
  | 'acoustic'
  | 'portal'
  | 'custom';

export interface Hotspot {
  id: string;
  xPercent: number;
  yPercent: number;
  title: string;
  type: 'metadata' | 'room_link' | 'image' | 'video' | 'info' | 'audio' | 'link';
  category: HotspotCategory;
  description: string;
  targetRoomId?: string;
  targetRoomName?: string;
  targetPanoramaUrl?: string;
  targetYaw?: number;
  icon?: string;
  color?: HotspotColor;
  mediaUrl?: string;
  article?: string;
  externalUrl?: string;
  audioUrl?: string;
}

export interface TourRoom {
  id: string;
  name: string;
  subtitle: string;
  panoramaUrl: string;
  thumbnailUrl: string;
  initialYaw: number;
  initialPitch: number;
  defaultHotspots: Hotspot[];
  featured?: boolean;
  backgroundAudioUrl?: string;
  nadirLogoUrl?: string;
  brightness?: number;
  contrast?: number;
  modelUrl?: string;
  lat?: number;
  lng?: number;
  floorPlanX?: number;
  floorPlanY?: number;
  spatialAlignment?: SpatialAlignment;
  alignmentMarkers?: AlignmentMarker[];
}

export default function TourEditorPage() {
  const params = useParams<{ projectId?: string; experienceId?: string }>();
  const projectId = params?.projectId || 'proj_smart_luxury_villa';
  const experienceId = params?.experienceId;
  // Experience identity for the tour. Resolved lazily: URL path/query wins,
  // otherwise a saved tour row's identity, otherwise resolved against the
  // experiences API (find, then create) with failures surfaced, never fatal.
  const [resolvedExperienceId, setResolvedExperienceId] = useState<string | null>(null);
  const savedExpIdRef = useRef<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const url = new URL(window.location.href);
      const urlExperience = url.searchParams.get('experience') || params?.experienceId || null;
      if (urlExperience) {
        setResolvedExperienceId(urlExperience);
        return;
      }
      const res = await resolveExperienceId({ projectId, savedExperienceId: savedExpIdRef.current });
      if (!cancelled && res.experienceId) setResolvedExperienceId(res.experienceId);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, params?.experienceId]);
  const [rooms, setRooms, { undo, redo, canUndo, canRedo, reset: resetHistory }] = useHistoryState<TourRoom[]>([]);
  const { showToast } = useAppStore();
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string>('');
  const [addMode, setAddMode] = useState(false);
  const [addHotspotKind, setAddHotspotKind] = useState<'metadata' | 'info' | 'room_link' | null>(null);
  const [linkTargetId, setLinkTargetId] = useState<string>('');
  const [currentYaw, setCurrentYaw] = useState(0);
  const [currentPitch, setCurrentPitch] = useState(0);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [draggingOver, setDraggingOver] = useState(false);
  const [editingNodeId, setEditingNodeId] = useState<string>('');
  const [sectionTab, setSectionTab] = useState<SectionTab>('editor');
  const [mediaAssets, setMediaAssets] = useState<{ name: string; url: string }[]>([]);
  const imgRef = useRef<HTMLImageElement>(null);
  const dragHpRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const settingsRequestIdRef = useRef(0);
  const [importModal, setImportModal] = useState<ImportAnalysis | null>(null);
  const [pendingImportFile, setPendingImportFile] = useState<File | null>(null);
  const [pendingImportHadCubes, setPendingImportHadCubes] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [activeTool, setActiveTool] = useState<string>('select');
  const [galleryPanelOpen, setGalleryPanelOpen] = useState(false);
  const [galleryMulti, setGalleryMulti] = useState(false);
  const [galleryTargetId, setGalleryTargetId] = useState<string | null>(null);
  const [galaxyOpen, setGalaxyOpen] = useState(false);
  const [validationOpen, setValidationOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    items: ContextMenuItem[];
  } | null>(null);
  const [viewerSettings, setViewerSettings] = useState({
    mouseViewMode: 'drag' as 'drag' | 'qtvr',
    autorotateEnabled: false,
    fullscreenButton: true,
    viewControlButtons: true,
  });
  const [previewMode, setPreviewMode] = useState(false);

  // Compute validation issue count for the header badge
  const validationIssueCount = (() => {
    let count = 0;
    if (rooms.length === 0) { count++; return count; }
    if (rooms.length === 1) count++;
    rooms.forEach((room) => {
      if (!room.panoramaUrl) count++;
      if (!room.name || room.name === 'Untitled' || room.name === 'New Scene') count++;
      (room.defaultHotspots || []).forEach((hs) => {
        if (!hs.title || hs.title === 'New Hotspot') count++;
        if (hs.type === 'room_link') {
          if (!hs.targetRoomId) count++;
          else if (!rooms.some((r) => r.id === hs.targetRoomId)) count++;
        }
        if (hs.type === 'image' && !hs.mediaUrl) count++;
      });
      if (rooms.length > 1 && (room.defaultHotspots || []).filter((h) => h.type === 'room_link').length === 0) count++;
    });
    return count;
  })();

  const load = useCallback(async () => {
    try {
      const url = new URL(typeof window !== 'undefined' ? window.location.href : 'http://localhost/');
      const queryTour = url.searchParams.get('tour');
      const queryExperience = url.searchParams.get('experience');
      const lsTour = typeof window !== 'undefined' ? localStorage.getItem('viztr_active_tour') : null;
      const tourId = queryTour || lsTour || '';
      
      // If experienceId is provided, try to load from experience config first
      let data: any = null;
      if (experienceId || queryExperience) {
        const expId = experienceId || queryExperience;
        const expRes = await fetch(`/api/experience-configs?experienceId=${encodeURIComponent(expId!)}`);
        const expData = await expRes.json();
        if (expData.success && expData.configs && expData.configs.length > 0 && expData.configs[0].config?.rooms) {
          data = expData.configs[0].config;
        }
      }
      
      // Fallback to tour API
      if (!data) {
        const res = await fetch(`/api/tour${tourId ? `?tour=${encodeURIComponent(tourId)}` : ''}`);
        if (!res.ok) {
          // A 404 is fine here (fresh tour): empty canvas, not an error banner.
          if (res.status !== 404) setError(`failed to load tour (${res.status})`);
        } else {
          data = await res.json();
        }
      }

      const rooms = Array.isArray(data?.rooms) ? data.rooms : [];
      setRooms(rooms.map((r: any) => ({ ...r, panoramaUrl: r.panoramaUrl || '', defaultHotspots: r.defaultHotspots || [] })));
      resetHistory();
      setSelectedId((prev) => prev || rooms[0]?.id || '');
      if (data?.slug && typeof window !== 'undefined') {
        localStorage.setItem('viztr_active_tour', data.slug);
        const next = new URL(window.location.href);
        next.searchParams.set('tour', data.slug);
        window.history.replaceState({}, '', next.toString());
      }
      if (data?.experienceId) {
        savedExpIdRef.current = data.experienceId;
        setResolvedExperienceId((prev) => prev || data.experienceId);
      }
    } catch (e: any) {
      setError(e?.message || 'failed to load tour');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Sync alignment from selected TourRoom to engineStore when alignment tab is active
  const setSpatialAlignment = useEngineStore((s) => s.setSpatialAlignment);
  const setAlignmentMarkers = useEngineStore((s) => s.alignmentMarkers);
  useEffect(() => {
    if (sectionTab !== 'alignment' || !selectedId) return;
    const room = rooms.find((r) => r.id === selectedId);
    if (room) {
      if (room.spatialAlignment) {
        setSpatialAlignment(room.spatialAlignment);
      }
      if (room.alignmentMarkers) {
        useEngineStore.setState({ alignmentMarkers: room.alignmentMarkers });
      }
    }
  }, [sectionTab, selectedId, rooms, setSpatialAlignment]);

  const loadMedia = useCallback(async () => {
    try {
      const res = await fetch('/api/tour/media');
      const data = await res.json();
      setMediaAssets(Array.isArray(data.assets) ? data.assets : []);
    } catch {
      setMediaAssets([]);
    }
  }, []);

  const deleteAsset = useCallback(
    async (name: string) => {
      if (!window.confirm(`Delete "${name}" from the media library? This cannot be undone.`)) return;
      try {
        const res = await fetch(`/api/tour/media?name=${encodeURIComponent(name)}`, { method: 'DELETE' });
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error || `delete failed (${res.status})`);
        await loadMedia();
        showToast(`Deleted ${name}.`, 'success');
      } catch (e: any) {
        showToast(e?.message || 'Delete failed.', 'error');
      }
    },
    [loadMedia, showToast],
  );

  const addFromLibrary = (url: string) => {
    const name = url.split('/').pop()?.split('.')[0] || `Node ${rooms.length + 1}`;
    const id = `node-${Date.now().toString(36)}`;
    setRooms((prev) => [
      ...prev,
      {
        id,
        name,
        subtitle: 'New scene',
        panoramaUrl: url,
        thumbnailUrl: url,
        initialYaw: 0,
        initialPitch: 0,
        defaultHotspots: [],
      },
    ]);
    setSelectedId(id);
    setSaved(false);
  };

  const selected = rooms.find((r) => r.id === selectedId) || rooms[0];

  const [settings, setSettings] = useState<{
    live: boolean;
    publicUrl: string;
    slug?: string;
    theme: { accentColor: string; logoUrl: string; title: string };
    accessLevel: 'public' | 'private';
    version: number;
    vted?: Record<string, unknown>;
  } | null>(null);

  const loadSettings = useCallback(async () => {
    const requestId = ++settingsRequestIdRef.current;
    setSettingsLoading(true);
    try {
      const url = new URL(typeof window !== 'undefined' ? window.location.href : 'http://localhost/');
      const tourParam = url.searchParams.get('tour') || (typeof window !== 'undefined' ? localStorage.getItem('viztr_active_tour') : null) || '';
      const res = await fetch(`/api/tour/settings${tourParam ? `?tour=${encodeURIComponent(tourParam)}` : ''}`);
      if (requestId !== settingsRequestIdRef.current) return;
      if (!res.ok) {
        setSettings(null);
        return;
      }
      const data = await res.json();
      if (requestId !== settingsRequestIdRef.current) return;
      const bundle = data && typeof data === 'object' && data.settings ? data.settings : data;
      if (!bundle || typeof bundle !== 'object') {
        setSettings(null);
        return;
      }
      if (data?.slug && typeof window !== 'undefined') {
        localStorage.setItem('viztr_active_tour', data.slug);
        const next = new URL(window.location.href);
        next.searchParams.set('tour', data.slug);
        window.history.replaceState({}, '', next.toString());
      }
      setSettings({
        live: bundle.live !== false,
        publicUrl: bundle.publicUrl || `/virtual-tour/${data?.slug || ''}`,
        theme: {
          accentColor: '#dbfcff',
          logoUrl: '',
          title: 'VizTR Virtual Tour',
          ...(bundle.theme || {}),
        },
        accessLevel: bundle.accessLevel === 'private' ? 'private' : 'public',
        version: typeof bundle.version === 'number' ? bundle.version : 1,
      });
    } catch {
      if (requestId !== settingsRequestIdRef.current) return;
      setSettings(null);
    } finally {
      if (requestId === settingsRequestIdRef.current) setSettingsLoading(false);
    }
  }, []);

  const persistSettings = useCallback(async (next: any) => {
    try {
      const url = new URL(typeof window !== 'undefined' ? window.location.href : 'http://localhost/');
      const tourParam = url.searchParams.get('tour') || (typeof window !== 'undefined' ? localStorage.getItem('viztr_active_tour') : null) || '';
      const res = await fetch(`/api/tour/settings${tourParam ? `?tour=${encodeURIComponent(tourParam)}` : ''}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      if (!res.ok) {
        setError(`Save failed (${res.status})`);
        return;
      }
      setSettings(next);
    } catch (e: any) {
      setError(e?.message || 'save failed');
    }
  }, []);

  useEffect(() => {
    if (sectionTab === 'design' || sectionTab === 'settings') loadSettings();
    if (sectionTab === 'editor') loadMedia();
  }, [sectionTab, loadSettings, loadMedia]);

  const updateRoom = (roomId: string, updater: (r: TourRoom) => TourRoom) => {
    setRooms((prev) => prev.map((r) => (r.id === roomId ? updater(r) : r)));
    setSaved(false);
  };

  const setRoomField = (field: keyof TourRoom, value: any) => {
    if (!selected) return;
    updateRoom(selected.id, (r) => ({ ...r, [field]: value }));
  };

  const setFeaturedScene = () => {
    if (!selected) return;
    setRooms((prev) => prev.map((r) => ({ ...r, featured: r.id === selected.id })));
    setSaved(false);
  };

  // Non-editor tabs (settings / model / marketing) extracted to a plain
  // function-returning-JSX to avoid deeply-nested ternary brace fragility.
  const renderNonEditorTab = () => {
    if (sectionTab === 'marketing') {
      return (
        <div className="flex-1 overflow-y-auto">
          {settings ? (
            <MarketingPanel
              value={
                (settings as any).vted?.marketing || {
                  forms: [],
                  scripts: [],
                }
              }
              onChange={(marketing) => {
                setSettings({ ...settings, vted: { ...(settings as any).vted, marketing } } as any);
                setSaved(false);
              }}
              onSave={() => persistSettings(settings)}
              saved={saved}
              roomOptions={rooms.map((r) => ({ id: r.id, name: r.name }))}
              hotspotOptions={rooms.flatMap((r) =>
                r.defaultHotspots.map((h) => ({ id: h.id, name: h.title || '(untitled)' })),
              )}
            />
          ) : (
            <SettingsUnavailable loading={settingsLoading} onRetry={loadSettings} />
          )}
        </div>
      );
    }
    if (sectionTab === 'model') {
      return (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-xl mx-auto space-y-4">
            <h2 className="text-sm font-mono font-bold text-[#dbfcff]">Model — 3D Embed</h2>
            {selected ? (
              <div className="rounded-lg border border-[#353436] bg-[#201f20] p-3 space-y-2">
                <div className="text-[10px] font-mono text-[#A1A1AA]">
                  Scene: <span className="text-white">{selected.name}</span>
                </div>
                <label className="block text-[10px] font-mono uppercase tracking-wider text-[#A1A1AA]">
                  3D model URL (GLB / GLTF)
                </label>
                <input
                  value={selected.modelUrl || ''}
                  onChange={(e) => setRoomField('modelUrl', e.target.value)}
                  placeholder="https://…/model.glb"
                  className="w-full bg-[#201f20] border border-[#353436] rounded px-2 py-1.5 text-xs font-mono text-white"
                />
                <p className="text-[10px] font-mono text-[#71717A]">
                  The viewer overlays the model on the panorama. Saved as part of the room.
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-[#353436] bg-[#201f20] p-6 text-center text-xs font-mono text-[#71717A]">
                Select a scene to attach a 3D model.
              </div>
            )}
          </div>
        </div>
      );
    }
    // settings (default)
    return (
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-xl mx-auto space-y-4">
          <h2 className="text-sm font-mono font-bold text-[#dbfcff]">Settings — Publish</h2>
          {settings && (
            <>
              <div className="flex items-center justify-between rounded-lg border border-[#353436] bg-[#201f20] p-3">
                <span className="text-xs font-mono text-white">Tour is {settings.live ? 'LIVE' : 'OFFLINE'}</span>
                <button
                  onClick={() => persistSettings({ ...settings, live: !settings.live })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono ${settings.live ? 'bg-rose-500/20 text-rose-300' : 'bg-[#dbfcff] text-black'}`}
                >
                  {settings.live ? 'Take Offline' : 'Go Live'}
                </button>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-[#353436] bg-[#201f20] p-3">
                <span className="text-xs font-mono text-white">Access: {settings.accessLevel}</span>
                <button
                  onClick={() => persistSettings({ ...settings, accessLevel: settings.accessLevel === 'private' ? 'public' : 'private' })}
                  className="px-3 py-1.5 rounded-lg bg-[#201f20] border border-[#353436] text-xs font-mono text-white"
                >
                  Toggle {settings.accessLevel === 'private' ? 'Public' : 'Private'}
                </button>
              </div>
              <button
                onClick={() => persistSettings({ ...settings, version: (settings.version || 1) + 1 })}
                className="px-3 py-1.5 rounded-lg bg-[#201f20] border border-[#353436] text-xs font-mono text-white"
              >
                Clear Cache (v{settings.version || 1})
              </button>
            </>
          )}

          <h2 className="text-sm font-mono font-bold text-[#dbfcff] pt-4">Tour Viewer</h2>
          <div className="rounded-lg border border-[#353436] bg-[#201f20] p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-white">Mouse view mode</span>
              <select
                value={viewerSettings.mouseViewMode}
                onChange={(e) =>
                  setViewerSettings((s) => ({
                    ...s,
                    mouseViewMode: e.target.value as 'drag' | 'qtvr',
                  }))
                }
                className="bg-[#201f20] border border-[#353436] rounded px-2 py-1 text-xs font-mono text-white"
              >
                <option value="drag">Drag (click and look)</option>
                <option value="qtvr">QTVR</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-white">Autorotate</span>
              <button
                type="button"
                onClick={() =>
                  setViewerSettings((s) => ({ ...s, autorotateEnabled: !s.autorotateEnabled }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono ${
                  viewerSettings.autorotateEnabled
                    ? 'bg-[#dbfcff] text-black'
                    : 'bg-[#201f20] border border-[#353436] text-[#A1A1AA]'
                }`}
              >
                {viewerSettings.autorotateEnabled ? 'On' : 'Off'}
              </button>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-white">Fullscreen button</span>
              <button
                type="button"
                onClick={() =>
                  setViewerSettings((s) => ({ ...s, fullscreenButton: !s.fullscreenButton }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono ${
                  viewerSettings.fullscreenButton
                    ? 'bg-[#dbfcff] text-black'
                    : 'bg-[#201f20] border border-[#353436] text-[#A1A1AA]'
                }`}
              >
                {viewerSettings.fullscreenButton ? 'On' : 'Off'}
              </button>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-white">View control buttons</span>
              <button
                type="button"
                onClick={() =>
                  setViewerSettings((s) => ({ ...s, viewControlButtons: !s.viewControlButtons }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono ${
                  viewerSettings.viewControlButtons
                    ? 'bg-[#dbfcff] text-black'
                    : 'bg-[#201f20] border border-[#353436] text-[#A1A1AA]'
                }`}
              >
                {viewerSettings.viewControlButtons ? 'On' : 'Off'}
              </button>
            </div>
            <p className="text-[10px] font-mono text-[#71717A]">
              These settings are embedded in the exported Marzipano tour ZIP and used by the public viewer.
            </p>
          </div>
        </div>

        {/* Public Link */}
        <h2 className="text-sm font-mono font-bold text-[#dbfcff] pt-4">Public Link</h2>
        <div className="rounded-lg border border-[#353436] bg-[#201f20] p-3 space-y-3">
          {(() => {
            const url = new URL(typeof window !== 'undefined' ? window.location.href : 'http://localhost/');
            const tourSlug = settings?.publicUrl?.replace('/virtual-tour/', '') || settings?.slug || url.searchParams.get('tour') || '';
            const publicUrl = tourSlug ? `/virtual-tour/${tourSlug}` : '';
            const fullPublicUrl = publicUrl ? `${url.origin}${publicUrl}` : '';

            if (!tourSlug) {
              return (
                <div className="text-center py-4 text-xs font-mono text-[#71717A]">
                  <p>Tour not published yet.</p>
                  <p className="pt-2">Publish the tour to get a public link.</p>
                </div>
              );
            }

            return (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-mono text-[#A1A1AA] flex-1 truncate">Public URL</label>
                  <span className="flex-1 bg-[#201f20] border border-[#353436] rounded px-2 py-1.5 text-xs font-mono text-[#A1A1AA] truncate" title={fullPublicUrl}>
                    {fullPublicUrl}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(fullPublicUrl);
                      showToast('Public URL copied to clipboard', 'success');
                    }}
                    className="px-2 py-1 rounded bg-[#201f20] border border-[#353436] text-[#A1A1AA] hover:text-white hover:bg-[#353436] transition-colors"
                    title="Copy public URL"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => window.open(fullPublicUrl, '_blank')}
                    className="px-2 py-1 rounded bg-[#201f20] border border-[#353436] text-[#A1A1AA] hover:text-white hover:bg-[#353436] transition-colors"
                    title="Open in new tab"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const tourParam = url.searchParams.get('tour') || (typeof window !== 'undefined' ? localStorage.getItem('viztr_active_tour') : null) || '';
                      try {
                        const res = await fetch(`/api/tour/regenerate-slug${tourParam ? `?tour=${encodeURIComponent(tourParam)}` : ''}`, {
                          method: 'POST',
                        });
                        if (!res.ok) throw new Error('Failed to regenerate slug');
                        const data = await res.json();
                        const newSlug = data.slug;
                        const newPublicUrl = `/virtual-tour/${newSlug}`;
                        await persistSettings({ ...settings, slug: newSlug, publicUrl: newPublicUrl });
                        showToast('Slug regenerated', 'success');
                      } catch (e: any) {
                        showToast(e?.message || 'Failed to regenerate slug', 'error');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#201f20] border border-[#353436] text-xs font-mono text-white flex items-center gap-1.5 hover:bg-[#353436]"
                    title="Regenerate slug (changes the public URL)"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Regenerate Slug
                  </button>
                  <span className="text-[10px] font-mono text-[#71717A]">Changes the public URL; old links will break.</span>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    );
  };

  const replacePanorama = async (file: File) => {
    if (!selected) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/tour/upload', { method: 'POST', body: fd });
      if (!res.ok) throw new Error('upload failed');
      const { url } = await res.json();
      updateRoom(selected.id, (r) => ({ ...r, panoramaUrl: url, thumbnailUrl: url }));
    } catch (e: any) {
      setError(e?.message || 'upload failed');
    } finally {
      setUploading(false);
    }
  };

  const uploadAudio = async (file: File) => {
    if (!selected) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('kind', 'audio');
      const res = await fetch('/api/tour/upload', { method: 'POST', body: fd });
      if (!res.ok) throw new Error('audio upload failed');
      const { url } = await res.json();
      updateRoom(selected.id, (r) => ({ ...r, backgroundAudioUrl: url }));
    } catch (e: any) {
      setError(e?.message || 'audio upload failed');
    } finally {
      setUploading(false);
    }
  };

  // ---- Upload 360 image and create a node ----
  const parseFilename = (name: string): { floor?: string; room?: string } => {
    const base = name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
    const floorPatterns = [
      { regex: /\b(GF|Ground\s*Floor?)\b/i, floor: 'Ground Floor' },
      { regex: /\b(FF|First\s*Floor?)\b/i, floor: 'First Floor' },
      { regex: /\b(SF|Second\s*Floor?)\b/i, floor: 'Second Floor' },
      { regex: /\b(B1|Basement)\b/i, floor: 'Basement' },
      { regex: /\b(T|Terrace|Roof)\b/i, floor: 'Terrace' },
    ];
    let floor: string | undefined;
    for (const p of floorPatterns) {
      if (p.regex.test(base)) { floor = p.floor; break; }
    }
    const room = base
      .replace(/\b(GF|FF|SF|B1|Ground|First|Second|Basement|Terrace|Roof)\b/gi, '')
      .replace(/^\d+[\s._-]*/, '')
      .trim();
    return { floor, room: room || undefined };
  };

  const uploadFiles = async (files: FileList | File[]) => {
    setUploading(true);
    setError('');
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/tour/upload', { method: 'POST', body: fd });
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error || `upload failed (${res.status})`);
        const { url } = data;
        const id = `node-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const parsed = parseFilename(file.name);
        const newRoom: TourRoom = {
          id,
          name: (parsed.room || file.name.replace(/\.[^.]+$/, '')).slice(0, 40) || 'New Scene',
          subtitle: parsed.floor || 'User Upload',
          panoramaUrl: url,
          thumbnailUrl: url,
          initialYaw: 180,
          initialPitch: 0,
          defaultHotspots: [],
        };
        setRooms((prev) => [...prev, newRoom]);
        setSelectedId(id);
      }
      setSaved(false);
    } catch (e: any) {
      setError(e?.message || 'upload failed');
    } finally {
      setUploading(false);
    }
  };

  // ---- Node ops ----
  const renameNode = (id: string, name: string) =>
    updateRoom(id, (r) => ({ ...r, name }));

  const deleteNode = (id: string) => {
    setRooms((prev) => {
      const next = prev.filter((r) => r.id !== id);
      if (selectedId === id) setSelectedId(next[0]?.id || '');
      return next;
    });
    setSaved(false);
  };

  const duplicateNode = (id: string) => {
    const src = rooms.find((r) => r.id === id);
    if (!src) return;
    const copy: TourRoom = {
      ...src,
      id: `node-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: `${src.name} (copy)`,
      defaultHotspots: src.defaultHotspots.map((h) => ({ ...h, id: `hp-${Date.now()}-${Math.random()}` })),
    };
    setRooms((prev) => {
      const idx = prev.findIndex((r) => r.id === id);
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    setSelectedId(copy.id);
    setSaved(false);
  };

  const moveNode = (id: string, dir: -1 | 1) => {
    setRooms((prev) => {
      const idx = prev.findIndex((r) => r.id === id);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    setSaved(false);
  };

  // ---- Hotspot ops ----
  const handleImageClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!addMode || !selected) return;
    const rect = imgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const xPercent = ((e.clientX - rect.left) / rect.width) * 100;
    const yPercent = ((e.clientY - rect.top) / rect.height) * 100;
    const newHp: Hotspot = {
      id: `hp-${Date.now()}-${Math.random()}`,
      xPercent: Math.round(xPercent * 10) / 10,
      yPercent: Math.round(yPercent * 10) / 10,
      title: 'New Hotspot',
      type: 'metadata',
      category: 'custom',
      description: '',
      color: 'emerald',
      icon: 'info',
    };
    updateRoom(selected.id, (r) => ({
      ...r,
      defaultHotspots: [...r.defaultHotspots, newHp],
    }));
    setAddMode(false);
  };

  const updateHotspot = (hpId: string, patch: Partial<Hotspot>) => {
    if (!selected) return;
    updateRoom(selected.id, (r) => ({
      ...r,
      defaultHotspots: r.defaultHotspots.map((h) => (h.id === hpId ? { ...h, ...patch } : h)),
    }));
  };

  const deleteHotspot = (hpId: string) => {
    if (!selected) return;
    updateRoom(selected.id, (r) => ({
      ...r,
      defaultHotspots: r.defaultHotspots.filter((h) => h.id !== hpId),
    }));
  };

  const setPortalTarget = (hpId: string, targetId: string) => {
    const target = rooms.find((r) => r.id === targetId);
    if (!target) return;
    updateHotspot(hpId, {
      type: 'room_link',
      category: 'portal',
      targetRoomId: target.id,
      targetRoomName: target.name,
      targetPanoramaUrl: target.panoramaUrl,
      targetYaw: 180,
      icon: 'door',
      color: 'emerald',
    });
  };

  // ---- Drag hotspot to reposition ----
  const onHpPointerDown = (e: React.PointerEvent, hpId: string) => {
    e.stopPropagation();
    dragHpRef.current = hpId;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onHpPointerMove = (e: React.PointerEvent) => {
    if (!dragHpRef.current || !selected || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    const xPercent = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const yPercent = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    updateHotspot(dragHpRef.current, {
      xPercent: Math.round(xPercent * 10) / 10,
      yPercent: Math.round(yPercent * 10) / 10,
    });
  };
  const onHpPointerUp = () => {
    dragHpRef.current = null;
  };

  const openFilePicker = () => fileInputRef.current?.click();

  const onFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    try {
      const analysis = await analyzeZip(file);
      if (!analysis.ok) {
        showToast(analysis.fatal || 'Import failed.', 'error');
        return;
      }
      if (analysis.cubeCount === 0) {
        await commitImport(file, false);
        return;
      }
      setPendingImportFile(file);
      setPendingImportHadCubes(true);
      setImportModal(analysis);
    } finally {
      setImporting(false);
    }
  };

  const commitImport = async (file: File, hadCubes: boolean) => {
    setImporting(true);
    try {
      const result = await importTourFromZip(file);
      if (!result.ok || !result.tour) {
        showToast(result.fatal || 'Import failed.', 'error');
        return;
      }
      setRooms(result.tour.rooms.map((r: any) => ({ ...r, defaultHotspots: r.defaultHotspots || [] })));
      resetHistory();
      setSelectedId(result.tour.rooms[0]?.id || '');
      setSaved(false);
      const importedCount = result.tour.rooms.length;
      if (hadCubes) {
        showToast(
          `Imported ${importedCount} scene(s), skipped cube scene(s).`,
          'success',
        );
      } else {
        showToast(`Imported ${importedCount} scene(s).`, 'success');
      }
      if (result.warnings.length > 0) {
        const summary = result.warnings
          .slice(0, 3)
          .map((w) => w.message)
          .join(' · ');
        showToast(summary, 'info');
      }
    } catch (err: any) {
      showToast(err?.message || 'Import failed.', 'error');
    } finally {
      setImporting(false);
      setImportModal(null);
      setPendingImportFile(null);
      setPendingImportHadCubes(false);
    }
  };

  const cancelImport = () => {
    setImportModal(null);
    setPendingImportFile(null);
    setPendingImportHadCubes(false);
  };

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await exportTourToZip(rooms as any, {
        tourName: tourName || 'tour',
        viewerSettings,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = makeExportFilename(tourName || 'tour');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`Exported ${a.download}`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Export failed.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleNewTour = () => {
    if (rooms.length > 0 && !saved) {
      const ok = typeof window !== 'undefined'
        ? window.confirm('Start a new tour? Unsaved changes will be lost.')
        : true;
      if (!ok) return;
    }
    setRooms([]);
    setSelectedId('');
    setSaved(true);
    setError('');
    setAddMode(false);
    setAddHotspotKind(null);
    setLinkTargetId('');
    showToast('New tour started. Upload panoramas to begin.', 'info');
  };

  const tourName = rooms[0]?.name?.split(' - ')[0] || 'tour';

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const url = new URL(typeof window !== 'undefined' ? window.location.href : 'http://localhost/');
      const queryTour = url.searchParams.get('tour');
      const lsTour = typeof window !== 'undefined' ? localStorage.getItem('viztr_active_tour') : null;
      const tourId = queryTour || lsTour || '';
      const expId = resolvedExperienceId || savedExpIdRef.current || url.searchParams.get('experience') || undefined;
      const body: Record<string, unknown> = {
        version: settings?.version ?? 1,
        rooms,
        title: tourName,
        projectId,
      };
      if (expId) body.experienceId = expId;
      const res = await fetch(`/api/tour${tourId ? `?tour=${encodeURIComponent(tourId)}` : ''}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('save failed');
      const savedData = await res.json();
      setSaved(true);
      resetHistory();
      const slug = savedData?.slug || tourId;
      if (typeof window !== 'undefined') {
        localStorage.setItem('viztr_active_tour', slug);
        const next = new URL(window.location.href);
        next.searchParams.set('tour', slug);
        if (projectId) next.searchParams.set('project', projectId);
        if (expId) next.searchParams.set('experience', expId);
        window.history.replaceState({}, '', next.toString());
      }

      // Also serialize and send to VizTR Experience Config API — surfaced but
      // non-blocking: a tour save must never fail because config sync did.
      if (expId) {
        try {
          const config = serializeTourForExperienceConfig(rooms, settings, projectId, expId);
          const cfgRes = await fetch('/api/experience-configs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              experience_id: expId,
              config: { tour: config.tour },
              assets: config.assets,
              settings: {
                tour: config.settings,
                assets: config.assets,
                metadata: config.metadata,
              },
            }),
          });
          if (!cfgRes.ok && cfgRes.status !== 401) {
            setError('Tour saved, but Experience Config sync failed.');
          }
        } catch {
          setError('Tour saved, but Experience Config sync failed.');
        }
      }
      notifyEditorSave();
    } catch (e: any) {
      setError(e?.message || 'save failed');
    } finally {
      setSaving(false);
    }
  };

const handlePublish = async () => {
     if (publishing) return;
     await save();
     if (settings) {
       setPublishing(true);
       try {
         const url = new URL(typeof window !== 'undefined' ? window.location.href : 'http://localhost/');
         const tourParam = url.searchParams.get('tour') || (typeof window !== 'undefined' ? localStorage.getItem('viztr_active_tour') : null) || '';
         const res = await fetch(`/api/tour/settings${tourParam ? `?tour=${encodeURIComponent(tourParam)}` : ''}`, {
           method: 'PUT',
           headers: { 'Content-Type': 'application/json' },
           body: JSON.stringify({ live: true, accessLevel: 'public' }),
         });
         if (!res.ok) throw new Error(`Publish failed (${res.status})`);
         const data = await res.json();
         const slug = data?.slug || tourParam;
         const publicUrl = `/virtual-tour/${slug}`;
         await persistSettings({ ...settings, live: true, publicUrl });
         showToast('Tour published and set live!', 'success');
         showToast(`Public URL: ${publicUrl}`, 'info');
         if (typeof window !== 'undefined') {
           const next = new URL(window.location.href);
           next.searchParams.set('tour', slug);
           window.history.replaceState({}, '', next.toString());
           window.open(publicUrl, '_blank');
         }
       } catch (e: any) {
         showToast(e?.message || 'Publish failed.', 'error');
       } finally {
         setPublishing(false);
       }
     }
   };

  const handleGallerySelect = (url: string) => {
    if (!selected) return;
    const newHp: Hotspot = {
      id: `hp-${Date.now()}-${Math.random()}`,
      xPercent: 50,
      yPercent: 50,
      title: 'Gallery',
      type: 'image',
      category: 'custom',
      description: '',
      mediaUrl: url,
      color: 'cyan',
      icon: 'image',
    };
    updateRoom(selected.id, (r) => ({
      ...r,
      defaultHotspots: [...r.defaultHotspots, newHp],
    }));
    showToast('Gallery hotspot added. Click to position it.', 'success');
  };

  const openGalleryMulti = (hpId: string) => {
    setGalleryTargetId(hpId);
    setGalleryMulti(true);
    setGalleryPanelOpen(true);
    if (loadMedia) loadMedia();
  };

  const handleGalleryMultiSelect = (urls: string[]) => {
    if (!selected) return;
    const hpId = galleryTargetId;
    if (!hpId) return;
    updateRoom(selected.id, (r) => ({
      ...r,
      defaultHotspots: r.defaultHotspots.map((hp) => {
        const existing = (hp as { images?: string[] }).images || [];
        return hp.id === hpId
          ? { ...hp, images: Array.from(new Set([...existing, ...urls])) }
          : hp;
      }),
    }));
    showToast(`Added ${urls.length} photo(s).`, 'success');
  };

  const closeGalleryPanel = () => {
    setGalleryPanelOpen(false);
    setGalleryMulti(false);
    setGalleryTargetId(null);
  };

  const manifest = useMemo(() => buildTourManifest(rooms), [rooms]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (inEditable) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod) {
        switch (e.key.toLowerCase()) {
          case 'z':
            e.preventDefault();
            if (e.shiftKey) redo();
            else undo();
            return;
          case 'y':
            e.preventDefault();
            redo();
            return;
          case 's':
            e.preventDefault();
            save();
            return;
        }
        return;
      }
      if (sectionTab !== 'editor') return;
      switch (e.key.toLowerCase()) {
        case 'v':
          e.preventDefault();
          setActiveTool('select');
          setAddMode(false);
          setAddHotspotKind(null);
          break;
        case 'm':
          e.preventDefault();
          setActiveTool('metadata');
          setAddMode(true);
          setAddHotspotKind('metadata');
          break;
        case 'i':
          e.preventDefault();
          setActiveTool('info');
          setAddMode(true);
          setAddHotspotKind('info');
          break;
        case 'p':
          e.preventDefault();
          setActiveTool('portal');
          setAddMode(true);
          setAddHotspotKind('room_link');
          break;
        case 'g':
          e.preventDefault();
          setActiveTool('gallery');
          setGalleryMulti(false);
          setGalleryTargetId(null);
          setGalleryPanelOpen(true);
          break;
        case 's':
          e.preventDefault();
          if (selected) {
            updateRoom(selected.id, (r) => ({
              ...r,
              initialYaw: Math.round(currentYaw * 10) / 10,
              initialPitch: Math.round(currentPitch * 10) / 10,
            }));
            showToast(`Starting view saved: ${Math.round(currentYaw)}° / ${Math.round(currentPitch)}°`, 'success');
          }
          break;
        case 'r':
          e.preventDefault();
          if (!previewMode) setPreviewMode(true);
          break;
        case 't':
          e.preventDefault();
          setSectionTab('settings');
          break;
        case 'escape':
          e.preventDefault();
          setActiveTool('select');
          setAddMode(false);
          setAddHotspotKind(null);
          setLinkTargetId('');
          closeGalleryPanel();
          break;
        case 'a':
          e.preventDefault();
          setSectionTab('alignment');
          break;
        case 'Escape':
          if (previewMode) { setPreviewMode(false); return; }
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    undo,
    redo,
    save,
    sectionTab,
    selected,
    currentYaw,
    currentPitch,
    projectId,
    previewMode,
    setActiveTool,
    setAddMode,
    setAddHotspotKind,
    setLinkTargetId,
    setSectionTab,
    closeGalleryPanel,
    updateRoom,
    showToast,
  ]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#131314] text-white flex items-center justify-center gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#dbfcff]" /> Loading tour editor…
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-[#131314] text-white overflow-hidden">
      <EditorHeader
        roomsCount={rooms.length}
        hotspotsCount={rooms.reduce((a, r) => a + r.defaultHotspots.length, 0)}
        saved={saved}
        saving={saving}
        canUndo={canUndo}
        canRedo={canRedo}
        onSave={save}
        onUndo={undo}
        onRedo={redo}
        onImportTour={openFilePicker}
        onExportTour={handleExport}
        onNewTour={handleNewTour}
        onPublish={handlePublish}
        onPreviewLive={() => {
          const url = new URL(typeof window !== 'undefined' ? window.location.href : 'http://localhost/');
          const tourSlug = settings?.publicUrl?.replace('/virtual-tour/', '') || settings?.slug || url.searchParams.get('tour') || '';
          if (tourSlug) {
            window.open(`/virtual-tour/${tourSlug}`, '_blank');
          } else {
            showToast('Tour not published yet', 'error');
          }
        }}
        publishing={publishing}
        busy={importing || uploading || exporting}
        leftOpen={leftOpen}
        rightOpen={rightOpen}
        onToggleLeft={() => setLeftOpen(!leftOpen)}
        onToggleRight={() => setRightOpen(!rightOpen)}
        onValidate={() => setValidationOpen(!validationOpen)}
        validationIssueCount={validationIssueCount}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".zip,application/zip"
        onChange={onFileSelected}
        className="hidden"
        aria-hidden="true"
      />

      <ImportPreviewModal
        open={importModal !== null}
        tourName={importModal?.tourName || ''}
        totalScenes={importModal?.sceneCount || 0}
        equirectCount={importModal?.equirectCount || 0}
        cubeCount={importModal?.cubeCount || 0}
        hotspotCount={importModal?.hotspotCount || 0}
        onConfirm={() => pendingImportFile && commitImport(pendingImportFile, pendingImportHadCubes)}
        onCancel={cancelImport}
      />

      <SectionTabs active={sectionTab} onChange={setSectionTab} />

      {error && (
        <div className="px-4 py-2 bg-rose-950/40 border-b border-rose-900 text-rose-300 text-xs font-mono flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            className="text-rose-400 hover:text-rose-200 text-xs"
            aria-label="Dismiss error"
          >
            ✕
          </button>
        </div>
      )}

      {settingsLoading && settings === null && sectionTab !== 'editor' && sectionTab !== 'model' && (
        <div className="px-4 py-2 border-b border-[#353436] bg-[#201f20] text-[#A1A1AA] text-xs font-mono flex items-center gap-2">
          <Loader2 className="w-3 h-3 animate-spin" />
          Loading settings…
        </div>
      )}

      {sectionTab === 'editor' ? (
      previewMode ? (
        <div className="flex-1 relative">
          {selected ? (
            <MarzipanoViewer
              key={selected.id}
              scene={tourRoomToScene(selected, { rooms: rooms as any })}
              onHotspotClick={(hotspot) => {
                if (hotspot.action === 'teleport' && hotspot.target) {
                  const target = rooms.find((r) => r.id === hotspot.target);
                  if (target) {
                    setSelectedId(target.id);
                    return;
                  }
                }
                setSectionTab('editor');
                requestAnimationFrame(() => {
                  const el = document.querySelector(`[data-hotspot-inspector="${hotspot.id}"]`);
                  el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                });
              }}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-xs font-mono text-[#71717A]">
              No scenes yet — upload a 360° image to see a live preview.
            </div>
          )}
          <button
            onClick={() => setPreviewMode(false)}
            className="absolute top-4 right-4 z-50 px-3 py-1.5 rounded-lg bg-black/80 text-white text-xs font-mono backdrop-blur"
          >
            Exit Preview (Esc)
          </button>
        </div>
      ) : (
      <div className="flex flex-1 min-h-0">
        <div
          className={
            leftOpen
              ? 'shrink-0 overflow-hidden transition-[width] duration-200'
              : 'w-0 shrink-0 overflow-hidden border-r border-[#353436] transition-[width] duration-200'
          }
        >
          <NodeListSidebar
            rooms={rooms}
            selectedId={selectedId}
            featuredId={rooms.find((r) => r.featured)?.id || ''}
            editingNodeId={editingNodeId}
            mediaAssets={mediaAssets}
            draggingOver={draggingOver}
            uploading={uploading}
            onSelect={setSelectedId}
            onStartRename={setEditingNodeId}
            onCommitRename={(id, name) => renameNode(id, name)}
            onMove={moveNode}
            onDuplicate={duplicateNode}
            onDelete={deleteNode}
            onAddFromLibrary={addFromLibrary}
            onUploadFiles={uploadFiles}
            onDeleteAsset={deleteAsset}
            onRefreshMedia={loadMedia}
            onSetDraggingOver={setDraggingOver}
            onCollapse={() => setLeftOpen(false)}
          />
        </div>
        {!leftOpen && (
          <button
            type="button"
            onClick={() => setLeftOpen(true)}
            aria-label="Expand nodes panel"
            aria-pressed="true"
            title="Expand nodes panel"
            className="w-6 shrink-0 border-r border-[#353436] flex items-center justify-center text-[#71717A] hover:text-white hover:bg-[#201f20]"
          >
            <PanelLeftOpen className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Preview + placement */}
        <main
          className="flex-1 flex flex-col min-w-0"
          onPointerMove={onHpPointerMove}
          onPointerUp={onHpPointerUp}
          onContextMenu={(e) => {
            if (sectionTab !== 'editor') return;
            e.preventDefault();
            const items: ContextMenuItem[] = [
              {
                label: 'Add Metadata Hotspot',
                icon: <MapPin className="w-3.5 h-3.5" />,
                action: () => {
                  setActiveTool('metadata');
                  setAddMode(true);
                  setAddHotspotKind('metadata');
                },
              },
              {
                label: 'Add Info Hotspot',
                icon: <Info className="w-3.5 h-3.5" />,
                action: () => {
                  setActiveTool('info');
                  setAddMode(true);
                  setAddHotspotKind('info');
                },
              },
              {
                label: 'Add Portal',
                icon: <LinkIcon className="w-3.5 h-3.5" />,
                action: () => {
                  setActiveTool('portal');
                  setAddMode(true);
                  setAddHotspotKind('room_link');
                },
                disabled: rooms.filter((r) => r.id !== selectedId).length === 0,
              },
              { label: '---', icon: null, action: () => {} },
              {
                label: 'Set Starting View',
                icon: <Compass className="w-3.5 h-3.5" />,
                action: () => {
                  if (selected) {
                    updateRoom(selected.id, (r) => ({
                      ...r,
                      initialYaw: Math.round(currentYaw * 10) / 10,
                      initialPitch: Math.round(currentPitch * 10) / 10,
                    }));
                    showToast(`Default view set: ${Math.round(currentYaw)}° / ${Math.round(currentPitch)}°.`, 'success');
                  }
                },
              },
            ];
            setContextMenu({ x: e.clientX, y: e.clientY, items });
          }}
        >
          {selected ? (
            <>
              <div className="relative flex-1 bg-black overflow-hidden flex items-center justify-center">
                {!previewMode && (
                  <button
                    type="button"
                    onClick={() => setGalaxyOpen(true)}
                    className="absolute bottom-3 right-3 z-40 px-3 py-1.5 rounded-lg bg-[#201f20]/95 border border-[#353436] text-xs font-mono text-[#A1A1AA] hover:text-white hover:border-[#dbfcff] shadow-xl backdrop-blur"
                  >
                    Map
                  </button>
                )}
                <PanoramaPreview
                  panoramaUrl={selected.panoramaUrl}
                  hotspots={selected.defaultHotspots.map((h) => ({
                    id: h.id,
                    xPercent: h.xPercent,
                    yPercent: h.yPercent,
                    title: h.title,
                    type: h.type as any,
                  }))}
                  initialYaw={selected.initialYaw}
                  initialPitch={selected.initialPitch}
                  addMode={addMode}
                  onViewChange={(yawDeg, pitchDeg) => {
                    setCurrentYaw(yawDeg);
                    setCurrentPitch(pitchDeg);
                  }}
                  onHotspotClick={(id) => {
                    // Scroll the hotspot into view in the inspector
                    const el = document.querySelector(`[data-hotspot-inspector="${id}"]`);
                    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                  onHotspotPositionChange={(id, xPct, yPct) => {
                    updateHotspot(id, {
                      xPercent: xPct,
                      yPercent: yPct,
                    });
                  }}
                  onRequestAddHotspot={(xPct, yPct) => {
                    const kind = addHotspotKind || 'metadata';
                    let newHp: Hotspot;
                    if (kind === 'room_link') {
                      if (!linkTargetId) {
                        showToast('Pick a target scene before placing a link hotspot.', 'error');
                        return;
                      }
                      const target = rooms.find((r) => r.id === linkTargetId);
                      newHp = {
                        id: `hp-${Date.now()}-${Math.random()}`,
                        xPercent: xPct,
                        yPercent: yPct,
                        title: target ? `→ ${target.name}` : 'Portal',
                        type: 'room_link',
                        category: 'portal',
                        description: '',
                        targetRoomId: linkTargetId,
                        targetRoomName: target?.name,
                        targetPanoramaUrl: target?.panoramaUrl,
                        targetYaw: 180,
                        color: 'emerald',
                        icon: 'door',
                      };
                    } else if (kind === 'info') {
                      newHp = {
                        id: `hp-${Date.now()}-${Math.random()}`,
                        xPercent: xPct,
                        yPercent: yPct,
                        title: 'Info',
                        type: 'info',
                        category: 'custom',
                        description: '',
                        article: '',
                        color: 'cyan',
                        icon: 'info',
                      };
                    } else {
                      newHp = {
                        id: `hp-${Date.now()}-${Math.random()}`,
                        xPercent: xPct,
                        yPercent: yPct,
                        title: 'New Hotspot',
                        type: 'metadata',
                        category: 'custom',
                        description: '',
                        color: 'emerald',
                        icon: 'info',
                      };
                    }
                    updateRoom(selected.id, (r) => ({
                      ...r,
                      defaultHotspots: [...r.defaultHotspots, newHp],
                    }));
                    setAddMode(false);
                    setAddHotspotKind(null);
                  }}
                  className="w-full h-full"
                />

                {/* Phase 3: Orientation bar + mini-map overlay */}
                <OrientationBar
                  yaw={currentYaw}
                  pitch={currentPitch}
                  roll={0}
                  initialYaw={selected.initialYaw}
                  initialPitch={selected.initialPitch}
                  hotspotCount={selected.defaultHotspots.length}
                  panoramaUrl={selected.panoramaUrl}
                  hotspots={selected.defaultHotspots.map((h) => ({ id: h.id, xPercent: h.xPercent, yPercent: h.yPercent }))}
                  onSaveDefault={() => {
                    updateRoom(selected.id, (r) => ({
                      ...r,
                      initialYaw: Math.round(currentYaw * 10) / 10,
                      initialPitch: Math.round(currentPitch * 10) / 10,
                    }));
                    showToast(
                      `Default view set: ${Math.round(currentYaw)}° / ${Math.round(currentPitch)}°.`,
                      'success',
                    );
                  }}
                  onSetNorth={() => {
                    setRoomField('initialYaw', 0);
                    setRoomField('initialPitch', 0);
                    showToast('North set to 0°.', 'success');
                  }}
                />

                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2">
                  {addMode && addHotspotKind === 'room_link' && (
                    <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-full bg-[#201f20]/95 border border-[#353436] shadow-xl backdrop-blur">
                      <span className="text-[10px] font-mono text-[#A1A1AA]">Target:</span>
                      <select
                        value={linkTargetId}
                        onChange={(e) => setLinkTargetId(e.target.value)}
                        className="bg-[#131314] border border-[#353436] rounded px-1.5 py-0.5 text-[10px] font-mono text-white max-w-[180px]"
                      >
                        <option value="">Select scene…</option>
                        {rooms
                          .filter((r) => r.id !== selected.id)
                          .map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 px-1.5 py-1.5 rounded-full bg-[#201f20]/95 border border-[#353436] shadow-xl backdrop-blur">
                    <button
                      type="button"
                      onClick={() => {
                        const next = addMode && addHotspotKind === 'metadata' ? false : true;
                        setAddMode(next);
                        setAddHotspotKind(next ? 'metadata' : null);
                        setActiveTool(next ? 'metadata' : 'select');
                      }}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${
                        addMode && addHotspotKind === 'metadata'
                          ? 'bg-emerald-500 text-black'
                          : 'text-[#A1A1AA] hover:text-white'
                      }`}
                      title="Add metadata hotspot"
                    >
                      <MapPin className="w-3 h-3" /> Metadata
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = addMode && addHotspotKind === 'info' ? false : true;
                        setAddMode(next);
                        setAddHotspotKind(next ? 'info' : null);
                        setActiveTool(next ? 'info' : 'select');
                      }}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${
                        addMode && addHotspotKind === 'info'
                          ? 'bg-cyan-500 text-black'
                          : 'text-[#A1A1AA] hover:text-white'
                      }`}
                      title="Add info hotspot"
                    >
                      <Info className="w-3 h-3" /> Info
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = addMode && addHotspotKind === 'room_link' ? false : true;
                        setAddMode(next);
                        setAddHotspotKind(next ? 'room_link' : null);
                        setActiveTool(next ? 'portal' : 'select');
                        if (!next) setLinkTargetId('');
                      }}
                      disabled={rooms.filter((r) => r.id !== selected.id).length === 0}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${
                        addMode && addHotspotKind === 'room_link'
                          ? 'bg-violet-500 text-black'
                          : 'text-[#A1A1AA] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed'
                      }`}
                      title="Add link hotspot to another scene"
                    >
                      <DoorOpen className="w-3 h-3" /> Link
                    </button>
                    {addMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setAddMode(false);
                          setAddHotspotKind(null);
                          setLinkTargetId('');
                          setActiveTool('select');
                        }}
                        className="ml-1 px-2 py-1 rounded-full text-[10px] font-mono text-[#A1A1AA] hover:text-white"
                        title="Cancel"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                  {addMode && (
                    <div className="px-3 py-1 rounded-full bg-[#dbfcff] text-black text-[10px] font-mono font-bold animate-pulse shadow-xl">
                      Click on the panorama to place a{' '}
                      {addHotspotKind === 'room_link' ? 'link' : addHotspotKind} hotspot
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : rooms.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <div className="max-w-md w-full text-center space-y-4 rounded-xl border border-[#353436] bg-[#201f20] p-6">
                <Compass className="w-10 h-10 text-[#dbfcff] mx-auto" />
                <h2 className="text-sm font-mono font-bold text-white">
                  Create your first virtual tour
                </h2>
                <p className="text-[11px] font-mono text-[#A1A1AA]">
                  Upload one or more 360° panoramas to get started. You can add hotspots,
                  set initial views, and connect scenes with link hotspots.
                </p>
                <div className="flex items-center justify-center gap-2 pt-2">
                  <label className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#dbfcff] hover:bg-[#34b876] text-black text-xs font-bold font-mono cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Upload panoramas
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => e.target.files && uploadFiles(e.target.files)}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={openFilePicker}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#353436] bg-[#201f20] text-[#A1A1AA] hover:text-white text-xs font-mono font-bold"
                  >
                    <FolderUp className="w-3.5 h-3.5" />
                    Import ZIP
                  </button>
                </div>
                <p className="text-[10px] font-mono text-[#71717A] pt-2">
                  Recommended: 4096×2048 equirectangular JPG, 80–90% quality.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-[#71717A] font-mono">
              Upload or select a node to begin.
            </div>
          )}
        </main>

        {/* Right panel: validation or hotspot inspector */}
        {validationOpen && rightOpen && (
          <div className="w-72 shrink-0 border-l border-[#353436] h-full">
            <EditorValidationPanel
              rooms={rooms}
              onSelectRoom={(id) => {
                setSelectedId(id);
                setValidationOpen(false);
              }}
              onSelectHotspot={(roomId, hotspotId) => {
                setSelectedId(roomId);
                setValidationOpen(false);
                setTimeout(() => {
                  const el = document.querySelector(`[data-hotspot-inspector="${hotspotId}"]`);
                  el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 100);
              }}
            />
          </div>
        )}
        {!validationOpen && selected && rightOpen && (
          <EditorRightSidebar
            selected={selected}
            allRooms={rooms}
            onUpdateRoom={(patch) => updateRoom(selected.id, (r) => ({ ...r, ...patch }))}
            onReplacePanorama={replacePanorama}
            onUploadAudio={uploadAudio}
            onSetFeatured={setFeaturedScene}
            uploading={uploading}
            onUpdateHotspot={updateHotspot}
            onDeleteHotspot={deleteHotspot}
            onCopyHotspot={(hpId) => {
              const hp = selected.defaultHotspots.find((h) => h.id === hpId);
              if (hp) {
                updateRoom(selected.id, (r) => ({
                  ...r,
                  defaultHotspots: [
                    ...r.defaultHotspots,
                    { ...hp, id: `hp-${Date.now()}-${Math.random()}` },
                  ],
                }));
              }
            }}
            onSetPortalTarget={setPortalTarget}
            onAddPhotos={(hpId) => openGalleryMulti(hpId)}
            onCollapse={() => setRightOpen(false)}
          />
        )}
        {(selected || validationOpen) && !rightOpen && (
          <button
            type="button"
            onClick={() => setRightOpen(true)}
            aria-label="Expand inspector panel"
            aria-pressed="true"
            title="Expand inspector panel"
            className="w-6 shrink-0 border-l border-[#353436] flex items-center justify-center text-[#71717A] hover:text-white hover:bg-[#201f20]"
          >
            <PanelRightOpen className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      )
      ) : sectionTab === 'design' ? (
        <div className="flex-1 overflow-y-auto">
          {settings ? (
            <DesignTabPanel
              value={
                (settings as any).vted?.design || {
                  preset: 'default',
                  primaryColor: settings.theme.accentColor,
                  textColor: '#e5e2e3',
                  primaryFont: 'Inter',
                  secondaryFont: 'Inter',
                }
              }
              onChange={(design) => {
                const next = { ...settings, vted: { ...(settings as any).vted, design } } as any;
                // Also keep the legacy `theme.accentColor` in sync
                next.theme = { ...settings.theme, accentColor: design.primaryColor || settings.theme.accentColor };
                setSettings(next);
                setSaved(false);
              }}
              onSave={() => persistSettings(settings)}
              saved={saved}
            />
          ) : (
            <SettingsUnavailable loading={settingsLoading} onRetry={loadSettings} />
          )}
        </div>
      ) : sectionTab === 'components' ? (
        <div className="flex-1 overflow-y-auto">
          {settings ? (
            <ComponentStylesPanel
              form={
                (settings as any).vted?.formStyle || {
                  layout: 'dialog',
                  position: 'right',
                  backgroundColor: '#201f20',
                  overlayColor: '#00000080',
                }
              }
              polygon={
                (settings as any).vted?.polygonStyle || {
                  backgroundColor: '#FFFFFF20',
                  backgroundHoverColor: '#FFFFFF50',
                  borderColor: '#dbfcff',
                  borderHoverColor: '#dbfcff',
                  borderWidth: 2,
                }
              }
              popup={
                (settings as any).vted?.popupStyle || {
                  backgroundColor: '#201f20',
                  textColor: '#e5e2e3',
                }
              }
              onChangeForm={(formStyle) => {
                setSettings({ ...settings, vted: { ...(settings as any).vted, formStyle } } as any);
                setSaved(false);
              }}
              onChangePolygon={(polygonStyle) => {
                setSettings({ ...settings, vted: { ...(settings as any).vted, polygonStyle } } as any);
                setSaved(false);
              }}
              onChangePopup={(popupStyle) => {
                setSettings({ ...settings, vted: { ...(settings as any).vted, popupStyle } } as any);
                setSaved(false);
              }}
              onSave={() => persistSettings(settings)}
              saved={saved}
            />
          ) : (
            <SettingsUnavailable loading={settingsLoading} onRetry={loadSettings} />
          )}
        </div>
      ) : sectionTab === 'floorplan' ? (
        <div className="flex-1 overflow-y-auto">
          {settings ? (
            <FloorplanManager
              display={(settings as any).vted?.floorplanDisplay}
              onChangeDisplay={(floorplanDisplay) => {
                setSettings({ ...settings, vted: { ...(settings as any).vted, floorplanDisplay } } as any);
                setSaved(false);
              }}
              onSave={() => persistSettings(settings)}
              saved={saved}
            />
          ) : (
            <SettingsUnavailable loading={settingsLoading} onRetry={loadSettings} />
          )}
        </div>
      ) : sectionTab === 'map' ? (
        <div className="flex-1 overflow-y-auto">
          {settings ? (
            <MapManager
              rooms={rooms}
              onUpdateRoom={(roomId, lat, lng) =>
                updateRoom(roomId, (r) => ({ ...r, lat, lng } as any))
              }
              display={(settings as any).vted?.googleMap}
              onChangeDisplay={(googleMap) => {
                setSettings({ ...settings, vted: { ...(settings as any).vted, googleMap } } as any);
                setSaved(false);
              }}
              onSave={() => persistSettings(settings)}
              saved={saved}
            />
          ) : (
            <SettingsUnavailable loading={settingsLoading} onRetry={loadSettings} />
          )}
        </div>
      ) : sectionTab === 'canvas' ? (
        <CanvasTab
          rooms={rooms}
          onUpdateRoom={(roomId, x, y) =>
            updateRoom(roomId, (r) => ({ ...r, floorPlanX: x, floorPlanY: y } as any))
          }
          onAutoLink={() => {
            // Create portal hotspots between scenes within ~0.02 degree lat/lng
            const radius = 0.02;
            const updates: Record<string, any> = {};
            rooms.forEach((r) => {
              const rLat = (r as any).lat;
              const rLng = (r as any).lng;
              if (typeof rLat !== 'number' || typeof rLng !== 'number') return;
              rooms.forEach((o) => {
                if (o.id === r.id) return;
                const oLat = (o as any).lat;
                const oLng = (o as any).lng;
                if (typeof oLat !== 'number' || typeof oLng !== 'number') return;
                const dLat = Math.abs(rLat - oLat);
                const dLng = Math.abs(rLng - oLng);
                if (dLat <= radius && dLng <= radius) {
                  const existing = r.defaultHotspots.find(
                    (h) => h.type === 'room_link' && (h as any).targetRoomId === o.id,
                  );
                  if (!existing) {
                    const hp = {
                      id: `hp-${Date.now()}-${Math.random()}`,
                      xPercent: 50,
                      yPercent: 50,
                      title: `→ ${o.name}`,
                      type: 'room_link' as const,
                      category: 'portal' as const,
                      description: '',
                      targetRoomId: o.id,
                      targetRoomName: o.name,
                      targetPanoramaUrl: o.panoramaUrl,
                      targetYaw: 180,
                      icon: 'door',
                      color: 'emerald',
                    };
                    updates[r.id] = {
                      ...r,
                      defaultHotspots: [...r.defaultHotspots, hp],
                    };
                  }
                }
              });
            });
            if (Object.keys(updates).length > 0) {
              setRooms((prev) => prev.map((r) => updates[r.id] || r));
              setSaved(false);
              showToast(`Auto-linked ${Object.keys(updates).length} scene(s).`, 'success');
            } else {
              showToast('No scenes within GPS radius.', 'info');
            }
          }}
          onSave={save}
          saved={saved}
        />
      ) : sectionTab === 'cta' ? (
        <div className="flex-1 overflow-y-auto">
          {settings ? (
            <CtaControlBarPanel
              cta={
                (settings as any).vted?.callToAction || {
                  layout: 'bubble',
                  position: 'right',
                  offsetLeft: 0,
                  offsetRight: 24,
                  offsetBottom: 96,
                }
              }
              onChangeCta={(callToAction) => {
                setSettings({ ...settings, vted: { ...(settings as any).vted, callToAction } } as any);
                setSaved(false);
              }}
              controlBar={(settings as any).vted?.controlBar || { items: VTED_CONTROL_BAR_DEFAULTS }}
              onChangeControlBar={(controlBar) => {
                setSettings({ ...settings, vted: { ...(settings as any).vted, controlBar } } as any);
                setSaved(false);
              }}
              onSave={() => persistSettings(settings)}
              saved={saved}
            />
          ) : (
            <SettingsUnavailable loading={settingsLoading} onRetry={loadSettings} />
          )}
        </div>
      ) : sectionTab === 'content' ? (
        <div className="flex-1 overflow-y-auto">
          {settings ? (
            <>
              <ContentSettingsPanel
                value={
                  (settings as any).vted?.content || {
                    multiLanguage: false,
                  }
                }
                onChange={(content) => {
                  setSettings({ ...settings, vted: { ...(settings as any).vted, content } } as any);
                  setSaved(false);
                }}
                onSave={() => persistSettings(settings)}
                saved={saved}
                sceneOptions={rooms.map((r) => ({ id: r.id, name: r.name }))}
              />

              <div className="max-w-3xl mx-auto px-4 pb-4 space-y-3">
                <h2 className="text-sm font-mono font-bold text-[#dbfcff]">All Hotspots</h2>
                {rooms.map((r) => (
                  <div key={r.id} className="rounded-lg border border-[#353436] bg-[#201f20] p-3">
                    <div className="text-xs font-mono text-white mb-1">{r.name}</div>
                    {r.defaultHotspots.length === 0 ? (
                      <div className="text-[10px] font-mono text-[#71717A]">No hotspots</div>
                    ) : (
                      r.defaultHotspots.map((h) => (
                        <div key={h.id} className="text-[10px] font-mono text-[#A1A1AA] flex justify-between">
                          <span>{h.title || '(untitled)'}</span>
                          <span className="text-[#71717A]">{h.type}</span>
                        </div>
                      ))
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <SettingsUnavailable loading={settingsLoading} onRetry={loadSettings} />
          )}
        </div>
      ) : sectionTab === 'alignment' ? (
        <div className="flex-1 min-h-0">
          <AlignmentPanel
            projectId={projectId}
            onAlignmentSave={(alignment, markers) => {
              setRooms((prev) =>
                prev.map((room) =>
                  room.id === selectedId
                    ? { ...room, spatialAlignment: alignment, alignmentMarkers: markers }
                    : room,
                ),
              );
              setSaved(false);
            }}
          />
        </div>
      ) : (
        renderNonEditorTab()
      )}

      {sectionTab === 'editor' && (
        <EditorBottomBar
          activeTool={activeTool}
          onSelectTool={(tool) => {
            setActiveTool(tool);
            if (tool === 'metadata') {
              setAddMode(true);
              setAddHotspotKind('metadata');
            } else if (tool === 'info') {
              setAddMode(true);
              setAddHotspotKind('info');
            } else if (tool === 'portal') {
              setAddMode(true);
              setAddHotspotKind('room_link');
            } else if (tool === 'gallery') {
              setGalleryMulti(false);
              setGalleryTargetId(null);
              setGalleryPanelOpen(true);
            } else if (tool === 'select') {
              setAddMode(false);
              setAddHotspotKind(null);
            } else if (tool === 'settings') {
              setSectionTab('settings');
            } else if (tool === 'preview') {
              setPreviewMode(true);
            } else {
              setAddMode(false);
              setAddHotspotKind(null);
            }
          }}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undo}
          onRedo={redo}
          onSetStartView={() => {
            if (selected) {
              updateRoom(selected.id, (r) => ({
                ...r,
                initialYaw: Math.round(currentYaw * 10) / 10,
                initialPitch: Math.round(currentPitch * 10) / 10,
              }));
              showToast(`Default view set: ${Math.round(currentYaw)}° / ${Math.round(currentPitch)}°.`, 'success');
            }
          }}
        />
      )}

      <SceneGalaxy
        open={galaxyOpen}
        scenes={manifest.scenes}
        links={manifest.links}
        currentId={selectedId}
        onSelect={(id) => setSelectedId(id)}
        onClose={() => setGalaxyOpen(false)}
        title="Tour map — click a room to select it"
      />

      <GalleryHotspotPanel
        open={galleryPanelOpen}
        onClose={closeGalleryPanel}
        onSelectMedia={handleGallerySelect}
        onSelectMediaMulti={galleryMulti ? handleGalleryMultiSelect : undefined}
        mediaAssets={mediaAssets}
        onRefreshMedia={loadMedia}
        multiple={galleryMulti}
      />

      {contextMenu && (
        <EditorContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenu.items}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}

function SettingsUnavailable({
  loading,
  onRetry,
}: {
  loading: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="max-w-sm w-full text-center space-y-3 rounded-xl border border-[#353436] bg-[#201f20] p-6">
        <div className="text-[#dbfcff] text-sm font-mono font-bold">
          {loading ? 'Loading settings…' : 'Settings unavailable'}
        </div>
        <p className="text-[10px] font-mono text-[#A1A1AA]">
          {loading
            ? 'Fetching the latest tour configuration.'
            : 'Could not load tour settings. Check your connection and retry.'}
        </p>
        {!loading && (
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1.5 rounded-lg bg-[#dbfcff] hover:bg-[#34b876] text-black text-xs font-bold font-mono"
          >
            Retry
          </button>
        )}
      </div>
    </div>
  );
}

