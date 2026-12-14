'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Eye,
  PanelLeftOpen,
  PanelRightOpen,
  Map,
  CheckCircle,
  Upload,
  Download,
  FolderOpen,
} from 'lucide-react';
import { tourToast as toast } from '@/lib/tourToast';
import { useTourStore } from '@/lib/tourClientStore';
import { uploadPanoramaFile, safeLocalStorageSet } from '@/lib/tour-builder/media-upload';
import { autoLinkRooms, isCuratedHighlightRoom, sanitizeRoomDisplayName } from '@/lib/tour-builder/auto-link';
import { generate16x9ThumbnailDataUrl } from '@/lib/tour-builder/thumbnail-generator';
import { TourGraphView } from './TourGraphView';
import { Phase5ThemePanel } from './Phase5ThemePanel';
import { Phase6ContentPanel } from './Phase6ContentPanel';
import { Phase7FloorplanModal } from './Phase7FloorplanModal';
import { Phase8LeadFormPanel } from './Phase8LeadFormPanel';
import { Phase9MarketingPanel } from './Phase9MarketingPanel';
import { Phase10DollhouseModal } from './Phase10DollhouseModal';
import { Phase11CollabStoragePanel } from './Phase11CollabStoragePanel';
import { Phase12EnterprisePanel } from './Phase12EnterprisePanel';
import { validateTour } from './ValidationPanel';
import { resolveExperienceId } from '@/lib/experienceResolver';
import type { SpatialProjectRecord } from '@/lib/spatial/types';

interface TourToolbarProps {
  projectId: string;
  activeSpatialProject?: SpatialProjectRecord | null;
  localModeInfo?: {
    activeFolder: string | null;
    openPromoteModal: () => void;
  };
  experienceId?: string;
  leftOpen: boolean;
  rightOpen: boolean;
  validationOpen: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
  onToggleValidation: () => void;
  onPreview?: () => void;
  selectedRoomId?: string;
  onSelectRoom?: (id: string) => void;
}

export function TourToolbar({
  projectId,
  activeSpatialProject,
  localModeInfo,
  experienceId,
  leftOpen,
  rightOpen,
  validationOpen,
  onToggleLeft,
  onToggleRight,
  onToggleValidation,
  onPreview,
  selectedRoomId = '',
  onSelectRoom = () => {},
}: TourToolbarProps) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [showGraph, setShowGraph] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [activePhasePanel, setActivePhasePanel] = useState<
    'theme' | 'content' | 'floorplan' | 'leads' | 'marketing' | 'dollhouse' | 'collab' | 'enterprise' | null
  >(null);
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(false);
  const [publishUrl, setPublishUrl] = useState('');
  const [previewHref, setPreviewHref] = useState('');
  const [autoLinkOnImport, setAutoLinkOnImport] = useState(true);
  const scenes = useTourStore((s) => s.scenes);
  const tourSettings = useTourStore((s) => s.tourSettings);
  const setScenes = useTourStore((s) => s.setScenes);
  const addRoom = useTourStore((s) => s.addRoom);
  const updateScene = useTourStore((s) => s.updateScene);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const prevScenesRef = useRef<string>('');

  const syncTourToCloud = React.useCallback(async () => {
    setSyncStatus('saving');
    try {
      const tourId = experienceId || projectId || 'default-tour';
      const res = await fetch('/api/tours/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tourId,
          title: tourId,
          scenes: useTourStore.getState().scenes,
          tourSettings: useTourStore.getState().tourSettings,
        }),
      });
      if (!res.ok) throw new Error('Sync failed');
      setSyncStatus('saved');
      setDirty(false);
    } catch {
      setSyncStatus('error');
    }
  }, [experienceId, projectId]);

  useEffect(() => {
    const scenesStr = JSON.stringify(scenes);
    if (prevScenesRef.current && scenesStr !== prevScenesRef.current) {
      setDirty(true);
      const timer = setTimeout(() => {
        void syncTourToCloud();
      }, 1500);
      prevScenesRef.current = scenesStr;
      return () => clearTimeout(timer);
    }
    prevScenesRef.current = scenesStr;
    return undefined;
  }, [scenes, tourSettings, syncTourToCloud]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const scenes = useTourStore.getState().scenes;
      const url = new URL(window.location.href);
      const tourId = url.searchParams.get('tour') || localStorage.getItem('viztr_active_tour') || '';
      const res = await fetch(`/api/tour${tourId ? `?tour=${encodeURIComponent(tourId)}` : ''}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: 1,
          rooms: scenes,
          title: scenes[0]?.name || 'Tour',
          projectId,
          experienceId: experienceId || undefined,
        }),
      });
      if (!res.ok) throw new Error('Save failed');
      const saved = await res.json();
      const slug = saved?.slug || activeSpatialProject?.slug || tourId;
      localStorage.setItem('viztr_active_tour', slug);
      const next = new URL(window.location.href);
      next.searchParams.set('tour', slug);
      if (projectId) next.searchParams.set('project', projectId);
      if (experienceId) next.searchParams.set('experience', experienceId);
      window.history.replaceState({}, '', next.toString());

      // Bi-directional sync back to the linked Spatial Pipeline project when selected
      if (activeSpatialProject?.id) {
        await fetch(
          `/api/spatial/projects/${encodeURIComponent(activeSpatialProject.id)}/tour-sync`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tourState: {
                scenes,
                tourSettings: useTourStore.getState().tourSettings,
                updatedAt: new Date().toISOString(),
                source: 'tour_builder_save',
              },
            }),
          }
        ).catch(() => {});
      }

      setSaved(true);
      setDirty(false);
      toast.success(
        activeSpatialProject
          ? `Tour saved & synced to ${activeSpatialProject.title}`
          : 'Tour saved'
      );
      setTimeout(() => setSaved(false), 2000);
    } catch (e: any) {
      setError(e?.message || 'Save failed');
      toast.error('Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleTestTour = async () => {
    const currentScenes = useTourStore.getState().scenes;
    const currentSettings = useTourStore.getState().tourSettings;
    const url = new URL(window.location.href);
    const tourParam =
      activeSpatialProject?.slug ||
      url.searchParams.get('tour') ||
      localStorage.getItem('viztr_active_tour') ||
      'default';
    const safeSlug = tourParam.replace(/[^a-zA-Z0-9._-]/g, '-') || 'default';

    const draftPayload = {
      tourId: safeSlug,
      title: currentSettings.name || safeSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      published: true,
      isDraft: true,
      scenes: currentScenes.map((s) => ({
        id: s.id,
        name: s.name,
        displayName: sanitizeRoomDisplayName(s.name, s.id),
        isCuratedHighlight: isCuratedHighlightRoom(s),
        type: s.type || '360',
        url: s.url || s.imageUrl || '/images/viztr/hero-pavilion.jpg',
        thumbnailUrl: s.thumbnailUrl || s.url || s.imageUrl || '/images/viztr/hero-pavilion.jpg',
        tileSource: s.tileSource,
        initialYaw: s.initialYaw ?? 0,
        initialPitch: s.initialPitch ?? 0,
        initialFov: s.initialFov ?? 75,
        hotspots: s.hotspots ?? [],
      })),
      tourSettings: currentSettings,
    };

    safeLocalStorageSet(`viztr_preview_tour_${safeSlug}`, JSON.stringify(draftPayload));
    try {
      await fetch('/api/tours/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draftPayload),
      });
    } catch {
      // LocalStorage preview fallback still allows instant preview
    }
    const nextPreviewHref = `/virtual-tour/${encodeURIComponent(safeSlug)}?preview=1`;
    setPreviewHref(nextPreviewHref);
    if (onPreview) {
      onPreview();
    } else {
      toast.success(`Preview draft ready at ${nextPreviewHref}`);
    }
  };

  const handlePublish = async () => {
    const scenes = useTourStore.getState().scenes;
    const errors = validateTour(scenes).filter((i) => i.type === 'error');
    if (errors.length > 0) {
      onToggleValidation();
      toast.error(`Fix ${errors.length} issue(s) before publishing: ${errors[0]?.message || ''}`);
      return;
    }

    if (scenes.length === 0) {
      toast.error('Add or load at least one room before publishing.');
      return;
    }

    // In Local Directory Workspace mode, open the one-click Local-to-Release Promotion dialog
    if (localModeInfo?.activeFolder && activeSpatialProject) {
      localModeInfo.openPromoteModal();
      return;
    }

    setPublishing(true);
    try {
      const url = new URL(window.location.href);
      const tourParam =
        activeSpatialProject?.slug ||
        url.searchParams.get('tour') ||
        localStorage.getItem('viztr_active_tour') ||
        'obsidian-pavilion-tour';
      const safeSlug = tourParam.replace(/[^a-zA-Z0-9._-]/g, '-') || 'obsidian-pavilion-tour';

      const floorRings = scenes.flatMap((s) =>
        (s.hotspots || [])
          .filter((h) => h.type === 'navigation' && h.targetSceneId)
          .map((h) => ({
            id: h.id,
            roomId: s.id,
            x: Math.sin((h.yaw * Math.PI) / 180) * 3,
            y: -1.6,
            z: -Math.cos((h.yaw * Math.PI) / 180) * 3,
            targetRoomId: h.targetSceneId!,
            label: h.label || 'Move',
          }))
      );

      const mattertags = scenes.flatMap((s) =>
        (s.hotspots || [])
          .filter((h) => h.type !== 'navigation')
          .map((h) => ({
            id: h.id,
            roomId: s.id,
            x: Math.sin((h.yaw * Math.PI) / 180) * 4,
            y: Math.sin((h.pitch * Math.PI) / 180) * 4,
            z: -Math.cos((h.yaw * Math.PI) / 180) * 4,
            title: h.label || 'Annotation',
            description: h.description || '',
          }))
      );

      const saveRes = await fetch('/api/tours/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tourId: safeSlug,
          title: safeSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          published: true,
          scenes: scenes.map((s) => ({
            id: s.id,
            name: s.name,
            displayName: sanitizeRoomDisplayName(s.name, s.id),
            isCuratedHighlight: isCuratedHighlightRoom(s),
            type: s.type || '360',
            url: s.url || s.imageUrl || '/360-images/00.jpg',
            thumbnailUrl: s.thumbnailUrl || s.url || s.imageUrl || '/360-images/00.jpg',
            worldPosition: s.position
              ? [s.position.x, s.position.y, s.position.z ?? 0]
              : undefined,
            floor: s.floor || 'floor-1',
            northOffset: s.northOffset ?? 0,
            areaSqFt: s.metadata?.areaSqFt,
            tileSource: s.tileSource,
            initialYaw: s.initialYaw ?? 0,
            initialPitch: s.initialPitch ?? 0,
            initialFov: s.initialFov ?? 75,
            hotspots: s.hotspots ?? [],
          })),
          tourSettings,
          presenter: {
            name: 'Mark Simpson',
            title: 'VizTR Architectural Showcase',
            phone: '770-877-1126',
            email: 'mark@marksimpsonrealty.com',
          },
          floorRings,
          mattertags,
          measurements: [],
        }),
      });

      if (!saveRes.ok) {
        const body = await saveRes.json().catch(() => null);
        throw new Error(body?.error || `Publish failed (${saveRes.status})`);
      }

      const saveData = await saveRes.json();
      const publicUrl = activeSpatialProject?.slug
        ? `/api/spatial/launch/${encodeURIComponent(activeSpatialProject.slug)}?service=virtual_tour`
        : saveData?.publicUrl || `/virtual-tour/${safeSlug}`;

      // Bi-directional publish sync back to the Spatial Pipeline project's active release
      if (activeSpatialProject?.id) {
        const syncRes = await fetch(
          `/api/spatial/projects/${encodeURIComponent(activeSpatialProject.id)}/tour-sync`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tourState: {
                scenes,
                tourSettings,
                floorRings,
                mattertags,
                published: true,
                updatedAt: new Date().toISOString(),
                source: 'tour_builder_publish',
              },
            }),
          }
        );
        if (!syncRes.ok) {
          throw new Error('Tour saved, but syncing published state to Spatial Release failed.');
        }
      }

      safeLocalStorageSet('viztr_active_tour', safeSlug);
      setPublished(true);
      setPublishUrl(publicUrl);
      setSyncStatus('saved');
      setDirty(false);
      toast.success(
        activeSpatialProject
          ? `Published & synced to ${activeSpatialProject.title} across all active spatial endpoints!`
          : `Tour Published Successfully! Live at ${publicUrl}`
      );
    } catch (e: any) {
      toast.error(e?.message || 'Publish failed');
    } finally {
      setPublishing(false);
    }
  };

  useEffect(() => {
    const handleSaveEvent = () => {
      handleSave();
    };
    window.addEventListener('tour-builder-save', handleSaveEvent);
    return () => window.removeEventListener('tour-builder-save', handleSaveEvent);
  }, []);

  const handleLoad = async () => {
    try {
      const url = new URL(window.location.href);
      const tourId =
        url.searchParams.get('tour') ||
        localStorage.getItem('viztr_active_tour') ||
        experienceId ||
        projectId ||
        'obsidian-pavilion-tour';

      const params = new URLSearchParams();
      if (tourId) params.set('tour', tourId);
      if (projectId) params.set('project', projectId);
      if (experienceId) params.set('experience', experienceId);

      const res = await fetch(`/api/tour${params.toString() ? `?${params.toString()}` : ''}`);
      if (res.status === 404) {
        toast.info('No saved tour found yet — add or import 360° rooms to save one.');
        return;
      }
      if (!res.ok) throw new Error(`Load failed (${res.status})`);
      const data = await res.json();
      if (!data || typeof data !== 'object') {
        toast.info('No saved tour data returned yet.');
        return;
      }
      const rawRooms = Array.isArray(data.rooms)
        ? data.rooms
        : Array.isArray(data.tour_scenes)
          ? data.tour_scenes
          : null;
      if (rawRooms && rawRooms.length > 0) {
        setScenes(
          rawRooms.map((r: any, idx: number) => ({
            id: String(r?.id || `room-${idx + 1}`),
            name: String(r?.name || r?.title || `Room ${idx + 1}`),
            type: r?.type || '360',
            url: String(r?.url || r?.panoramaUrl || r?.panorama_url || '/images/viztr/xr-virtual-tour.jpg'),
            thumbnailUrl: String(
              r?.thumbnailUrl || r?.thumbnail_url || r?.url || r?.panoramaUrl || '/images/viztr/xr-virtual-tour.jpg'
            ),
            initialYaw: typeof r?.initialYaw === 'number' ? r.initialYaw : 0,
            initialPitch: typeof r?.initialPitch === 'number' ? r.initialPitch : 0,
            initialFov: typeof r?.initialFov === 'number' ? r.initialFov : 75,
            hotspots: Array.isArray(r?.hotspots)
              ? r.hotspots
              : Array.isArray(r?.defaultHotspots)
                ? r.defaultHotspots
                : [],
            featured: Boolean(r?.featured),
          }))
        );
        toast.success(`Loaded ${rawRooms.length} room(s)`);
      } else {
        toast.info('Tour loaded (0 rooms).');
      }
      if (data.slug) {
        safeLocalStorageSet('viztr_active_tour', String(data.slug));
        const next = new URL(window.location.href);
        next.searchParams.set('tour', String(data.slug));
        if (projectId) next.searchParams.set('project', projectId);
        window.history.replaceState({}, '', next.toString());
      }
    } catch (e: any) {
      console.error('Failed to load tour:', e);
      toast.error(e?.message || 'Failed to load tour');
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const allFiles = Array.from(files);
    const modelFiles = allFiles.filter((f) => /\.(ply|glb|gltf|sog|splat|spz)$/i.test(f.name));
    const fileList = allFiles.filter((f) => f.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(f.name));
    if (fileInputRef.current) fileInputRef.current.value = '';

    if (modelFiles.length > 0) {
      const existingModels = useTourStore.getState().tourSettings.spatialModels || [];
      const addedModels = modelFiles.map((mf, i) => {
        const ext = (mf.name.split('.').pop() || 'glb').toLowerCase() as 'ply' | 'glb' | 'gltf' | 'sog' | 'splat' | 'spz';
        return {
          id: `model-${Date.now()}-${i}`,
          name: mf.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
          fileName: mf.name,
          format: ext,
          url: URL.createObjectURL(mf),
        };
      });
      useTourStore.getState().updateTourSettings({
        spatialModels: [...existingModels, ...addedModels],
      });
      toast.success(`Registered ${addedModels.length} 3D / Splat model(s) from upload.`);
    }

    await Promise.all(
      fileList.map(async (file, idx) => {
        const previewUrl = URL.createObjectURL(file);
        const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
        const roomName = cleanName || `Room ${String(scenes.length + idx + 1).padStart(2, '0')}`;
        const createdRoom = addRoom({
          name: roomName,
          type: '360',
          url: previewUrl,
          thumbnailUrl: previewUrl,
          initialYaw: 0,
          initialPitch: 0,
          initialFov: 75,
          hotspots: [],
        });

        try {
          const uploaded = await uploadPanoramaFile(file);
          const cdnUrl = typeof uploaded === 'string' ? uploaded : uploaded?.url || '';
          if (cdnUrl) {
            const thumb16x9 = await generate16x9ThumbnailDataUrl(cdnUrl);
            updateScene(createdRoom.id, { url: cdnUrl, imageUrl: cdnUrl, thumbnailUrl: thumb16x9 });
          }
        } catch (err) {
          toast.error(err instanceof Error ? err.message : `Failed to upload ${file.name}`);
        } finally {
          URL.revokeObjectURL(previewUrl);
        }
      })
    );

    if (autoLinkOnImport) {
      const latest = useTourStore.getState().scenes;
      if (latest.length >= 2) {
        const linked = autoLinkRooms(latest);
        setScenes(linked.scenes);
        toast.success(`Auto-linked ${linked.linksCreated} floor ring(s) on import.`);
      }
    }
  };

  const handleExport = () => {
    const data = useTourStore.getState().scenes;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tour-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFromDirectory = () => {
    const images = [
      '00.jpg', '01.jpg', '02.jpg', '03.jpg', '04.jpg',
      '05.jpg', '06.jpg', '07.jpg', '08.jpg', '09.jpg',
      '10.jpg', '11.jpg', '12.jpg', '13.jpg', '14.jpg',
      '15.jpg', '16.jpg', '17.jpg',
    ];
    images.forEach((img, index) => {
      addRoom({
        name: `Room ${index + 1}`,
        type: '360',
        url: `/360-images/${img}`,
        thumbnailUrl: `/360-images/${img}`,
        initialYaw: 0,
        initialPitch: 0,
        initialFov: 75,
        hotspots: [],
      });
    });
  };

  return (
    <>
      <div className="h-12 border-b border-[#353436] flex items-center justify-between px-4 bg-[#131314]">
        <div className="flex items-center gap-2">
          <button onClick={onToggleLeft} className="p-1.5 rounded hover:bg-white/5" title="Toggle Left Panel">
            <PanelLeftOpen className="w-4 h-4" />
          </button>
          <div className="h-4 w-px bg-[#353436]" />
          <button onClick={handleLoad} className="p-1.5 rounded hover:bg-white/5" title="Load Saved Tour">
            <Download className="w-4 h-4" />
          </button>
          <button onClick={handleExport} className="p-1.5 rounded hover:bg-white/5" title="Export Tour">
            <Upload className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-[#71717A]">Tour Builder</span>
          <span className="text-[10px] font-mono text-[#52525B]">&bull;</span>
          <span className="text-[10px] font-mono text-[#52525B]">{scenes.length} rooms</span>
          <span className="text-[10px] font-mono text-[#52525B]">&bull;</span>
          {syncStatus === 'saved' && (
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono">
              Saved to Cloud ✓
            </span>
          )}
          {syncStatus === 'saving' && (
            <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-mono">
              Saving changes... ⟳
            </span>
          )}
          {syncStatus === 'error' && (
            <button
              type="button"
              onClick={() => void syncTourToCloud()}
              className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[10px] font-mono hover:bg-rose-500/25 cursor-pointer"
            >
              Sync error - Click to retry
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden xl:flex items-center gap-1 mr-1">
            {(
              [
                { id: 'theme', label: 'Theme' },
                { id: 'content', label: 'Boundaries' },
                { id: 'floorplan', label: 'Floorplan' },
                { id: 'leads', label: 'Lead Form' },
                { id: 'marketing', label: 'Marketing' },
                { id: 'dollhouse', label: 'Dollhouse' },
                { id: 'collab', label: 'Collab & S3' },
                { id: 'enterprise', label: 'Enterprise' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setActivePhasePanel((prev) => (prev === tab.id ? null : tab.id))
                }
                className={`px-2 py-1 rounded-md text-[11px] font-mono border cursor-pointer ${
                  activePhasePanel === tab.id
                    ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
                    : 'bg-[#201f20] text-[#D5DDE3] border-[#353436] hover:border-[#63D7E8]/50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Compact Tools Menu for viewports below xl so all 8 studio panels remain accessible */}
          <div className="relative xl:hidden">
            <button
              type="button"
              onClick={() => setToolsMenuOpen((o) => !o)}
              className={`px-2.5 py-1 rounded-md text-xs font-mono border cursor-pointer ${
                activePhasePanel || toolsMenuOpen
                  ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
                  : 'bg-[#201f20] text-[#D5DDE3] border-[#353436] hover:border-[#63D7E8]/50'
              }`}
            >
              Tools ▾
            </button>
            {toolsMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-44 rounded-lg border border-[#353436] bg-[#131314] shadow-2xl py-1 z-50">
                {(
                  [
                    { id: 'theme', label: 'Theme' },
                    { id: 'content', label: 'Boundaries' },
                    { id: 'floorplan', label: 'Floorplan' },
                    { id: 'leads', label: 'Lead Form' },
                    { id: 'marketing', label: 'Marketing' },
                    { id: 'dollhouse', label: 'Dollhouse' },
                    { id: 'collab', label: 'Collab & S3' },
                    { id: 'enterprise', label: 'Enterprise' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActivePhasePanel((prev) => (prev === tab.id ? null : tab.id));
                      setToolsMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs font-mono cursor-pointer ${
                      activePhasePanel === tab.id
                        ? 'bg-[#63D7E8]/15 text-[#63D7E8] font-bold'
                        : 'text-[#D5DDE3] hover:bg-white/5'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => setShowGraph(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#201f20] hover:bg-[#353436] border border-[#353436] text-xs font-mono text-[#dbfcff]"
            title="Node Canvas Map"
          >
            <Map className="w-3.5 h-3.5" />
            <span>Node Canvas Map</span>
          </button>
          <button
            onClick={onToggleValidation}
            className={`p-1.5 rounded hover:bg-white/5 ${validationOpen ? 'text-[#dbfcff]' : ''}`}
            title="Validate"
          >
            <CheckCircle className="w-4 h-4" />
          </button>
          <div className="h-4 w-px bg-[#353436]" />
          <button
            onClick={handleTestTour}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#63D7E8] hover:bg-[#82E2F0] text-[#090d16] text-xs font-mono font-bold cursor-pointer"
            title="Test Tour Preview"
          >
            <span>Test Tour</span>
          </button>
          {previewHref && (
            <a
              href={previewHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] font-mono text-[#63D7E8] underline hover:text-[#dbfcff] whitespace-nowrap"
            >
              Open Tab ↗
            </a>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#353436] hover:bg-[#3F3F46] text-xs font-mono"
          >
            {saving ? 'Saving...' : saved ? 'Saved' : 'Save'}
            {dirty && !saved && <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />}
            {error && <span className="text-red-500 text-[10px]">{error}</span>}
          </button>
          <button
            onClick={handleImportFromDirectory}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#353436] hover:bg-[#3F3F46] text-xs font-mono"
            title="Import 360 Images"
          >
            <FolderOpen className="w-3.5 h-3.5" /> Import
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.ply,.glb,.gltf,.sog,.splat,.spz"
            multiple
            onChange={handleImport}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#353436] hover:bg-[#3F3F46] text-xs font-mono"
            title="Upload Images"
          >
            <Upload className="w-3.5 h-3.5" /> Upload
          </button>
          <label
            className="hidden xl:flex items-center gap-1 text-[10px] font-mono text-[#A1A1AA] cursor-pointer px-1.5"
            title="Automatically link rooms with floor rings after batch upload"
          >
            <input
              type="checkbox"
              checked={autoLinkOnImport}
              onChange={(e) => setAutoLinkOnImport(e.target.checked)}
              className="accent-[#63D7E8]"
            />
            Auto-Link
          </label>
          <button
            onClick={handlePublish}
            disabled={publishing}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-black text-xs font-mono font-bold ${publishing ? 'bg-[#34BF7D] cursor-wait' : published ? 'bg-[#22C55E]' : 'bg-[#dbfcff] hover:bg-[#34BF7D]'}`}
          >
            {publishing ? 'Publishing...' : published ? 'Published ✓' : 'Publish'}
          </button>
          {published && publishUrl && (
            <a
              href={publishUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] font-mono text-[#dbfcff] underline hover:text-[#34BF7D]"
            >
              View Live
            </a>
          )}
          <button onClick={onToggleRight} className="p-1.5 rounded hover:bg-white/5">
            <PanelRightOpen className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showGraph && (
        <TourGraphView
          selectedRoomId={selectedRoomId}
          onSelectRoom={onSelectRoom}
          onClose={() => setShowGraph(false)}
        />
      )}

      {activePhasePanel === 'theme' && (
        <Phase5ThemePanel onClose={() => setActivePhasePanel(null)} />
      )}
      {activePhasePanel === 'content' && (
        <Phase6ContentPanel onClose={() => setActivePhasePanel(null)} />
      )}
      {activePhasePanel === 'floorplan' && (
        <Phase7FloorplanModal
          selectedRoomId={selectedRoomId}
          onSelectRoom={onSelectRoom}
          onClose={() => setActivePhasePanel(null)}
        />
      )}
      {activePhasePanel === 'leads' && (
        <Phase8LeadFormPanel onClose={() => setActivePhasePanel(null)} />
      )}
      {activePhasePanel === 'marketing' && (
        <Phase9MarketingPanel onClose={() => setActivePhasePanel(null)} />
      )}
      {activePhasePanel === 'dollhouse' && (
        <Phase10DollhouseModal onClose={() => setActivePhasePanel(null)} />
      )}
      {activePhasePanel === 'collab' && (
        <Phase11CollabStoragePanel onClose={() => setActivePhasePanel(null)} />
      )}
      {activePhasePanel === 'enterprise' && (
        <Phase12EnterprisePanel onClose={() => setActivePhasePanel(null)} />
      )}
    </>
  );
}
