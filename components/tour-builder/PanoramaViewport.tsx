'use client';

import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import {
  MapPin,
  Navigation,
  Info,
  Image,
  Video,
  Music,
  Package,
  Eye,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  AlertTriangle,
} from 'lucide-react';
import { useTourStore } from '@/lib/tourClientStore';
import type { TourHotspot, HotspotType, SpatialModelEntry } from '@/lib/tourClientStore';
import { generate16x9ThumbnailDataUrl } from '@/lib/tour-builder/thumbnail-generator';
import { useContextMenu } from './ContextMenu';
import { useTourEngine } from '@/components/tour-viewer/useTourEngine';
import { setViewportView } from '@/lib/tour-builder/viewportView';
import { uploadPanoramaFile } from '@/lib/tour-builder/media-upload';
import { tourToast as toast } from '@/lib/tourToast';
import { HotspotRadialMenu } from './HotspotRadialMenu';
import { HotspotSettingsPopover } from './HotspotSettingsPopover';

interface PanoramaViewportProps {
  roomId: string;
  activeTool: string;
  selectedHotspotId: string;
  onSelectHotspot: (id: string) => void;
  onViewportClick?: (yaw: number, pitch: number) => void;
  onNavigateToRoom?: (roomId: string) => void;
}

const HOTSPOT_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  link: Navigation,
  info: Info,
  image: Image,
  video: Video,
  audio: Music,
  product: Package,
};

const TOOL_TYPES: Record<string, HotspotType> = {
  'hotspot-navigation': 'navigation',
  'hotspot-info': 'info',
  'hotspot-link': 'link',
  'hotspot-gallery': 'gallery',
  'hotspot-model3d': 'model3d',
};

const normalizeDeg = (d: number) => ((d % 360) + 360) % 360;

export function PanoramaViewport({
  roomId,
  activeTool,
  selectedHotspotId,
  onSelectHotspot,
  onViewportClick,
  onNavigateToRoom,
}: PanoramaViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const scenes = useTourStore((s) => s.scenes);
  const updateScene = useTourStore((s) => s.updateScene);
  const updateHotspot = useTourStore((s) => s.updateHotspot);
  const deleteHotspot = useTourStore((s) => s.deleteHotspot);
  const room = scenes.find((r) => r.id === roomId);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [forceOverlayDismissed, setForceOverlayDismissed] = useState(false);
  const [pendingFloorRing, setPendingFloorRing] = useState<{
    yaw: number;
    pitch: number;
  } | null>(null);
  const [floorRingTargetId, setFloorRingTargetId] = useState('');
  const [floorRingReciprocal, setFloorRingReciprocal] = useState(true);

  const [pendingMattertag, setPendingMattertag] = useState<{
    yaw: number;
    pitch: number;
    title: string;
    description: string;
    mediaUrl: string;
    linkUrl: string;
  } | null>(null);

  useEffect(() => {
    setForceOverlayDismissed(false);
    const timer = setTimeout(() => {
      setForceOverlayDismissed(true);
    }, 2500);
    return () => clearTimeout(timer);
  }, [room?.id, room?.url]);
  const [radialOpen, setRadialOpen] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [isCanvasDragOver, setIsCanvasDragOver] = useState(false);
  const [rotateModeId, setRotateModeId] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; preview: number } | null>(null);
  const dragRef = useRef<{ id: string; startX: number; startRotation: number } | null>(null);
  const previewRef = useRef(0);
  const dragMovedRef = useRef(false);
  const [projected, setProjected] = useState<Record<string, { x: number; y: number } | null>>({});
  const { showContextMenu } = useContextMenu();

  const engine = useTourEngine(containerRef, {
    scenes,
    activeSceneId: roomId,
    transitionDuration: 300,
  });

  const { syncSceneFloorRings, clearFloorRings, setSelectedFloorRing, setHoveredFloorRing, raycastFloorRing } = engine;

  useEffect(() => {
    if (!room) {
      clearFloorRings();
      return;
    }
    const navHotspots = (room.hotspots || [])
      .filter((h) => (h.type === 'navigation' || Boolean(h.targetSceneId)) && Boolean(h.targetSceneId))
      .map((h) => ({
        id: h.id,
        targetSceneId: h.targetSceneId,
        yaw: h.yaw,
        pitch: h.pitch,
      }));
    syncSceneFloorRings(navHotspots);
    setSelectedFloorRing(selectedHotspotId || null);
    return () => clearFloorRings();
  }, [room?.id, room?.hotspots, selectedHotspotId, syncSceneFloorRings, clearFloorRings, setSelectedFloorRing, room]);

  useEffect(() => {
    setRadialOpen(false);
    setPopoverOpen(false);
    setRotateModeId(null);
    setDrag(null);
    dragRef.current = null;
    previewRef.current = 0;
  }, [roomId]);

  const activeDragId = drag?.id ?? null;

  useEffect(() => {
    if (!activeDragId) return;
    const onMove = (e: MouseEvent) => {
      const session = dragRef.current;
      if (!session) return;
      const dx = e.clientX - session.startX;
      if (Math.abs(dx) > 2) dragMovedRef.current = true;
      const preview = normalizeDeg(session.startRotation + dx * 0.75);
      previewRef.current = preview;
      setDrag({ id: session.id, preview });
    };
    const onUp = () => {
      const session = dragRef.current;
      if (session) {
        if (previewRef.current !== session.startRotation) {
          updateHotspot(roomId, session.id, { rotation: previewRef.current });
        }
        dragRef.current = null;
        previewRef.current = 0;
      }
      setDrag(null);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [activeDragId, roomId, updateHotspot]);

  useEffect(() => {
    if (!rotateModeId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRotateModeId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rotateModeId]);

  // Current view readout (rad) derives from the engine's published view.
  const currentYaw = engine.view.yaw;
  const currentPitch = engine.view.pitch;
  const currentFov = engine.view.fov;

  // Publish the viewport view (deg) for the Inspector.
  useEffect(() => {
    setViewportView({
      yaw: (engine.view.yaw * 180) / Math.PI,
      pitch: (engine.view.pitch * 180) / Math.PI,
      fov: (engine.view.fov * 180) / Math.PI,
    });
  }, [engine.view]);

  // Project hotspots from sphere coords to screen pixels on every view change
  // (PanoramaPreview pattern) so they stay glued to the scene.
  useEffect(() => {
    if (!room) { setProjected({}); return; }
    const v = engine.getCurrentScene()?.view?.();
    if (!v?.coordinatesToScreen) { setProjected({}); return; }
    const next: Record<string, { x: number; y: number } | null> = {};
    for (const hs of room.hotspots || []) {
      const p = v.coordinatesToScreen({ yaw: hs.yaw, pitch: hs.pitch });
      next[hs.id] = p ? { x: p.x, y: p.y } : null;
    }
    setProjected(next);
  }, [engine.view, room]); // eslint-disable-line react-hooks/exhaustive-deps

  const containerRect = () => containerRef.current?.getBoundingClientRect();

  const placeHotspot = useCallback(
    (clientX: number, clientY: number) => {
      if (!room) return;
      const rect = containerRect();
      if (!rect) return;
      const coords = engine.screenToCoordinates(clientX - rect.left, clientY - rect.top);
      if (!coords) return;
      const type = TOOL_TYPES[activeTool] || 'info';
      const newHotspot: TourHotspot = {
        id: `hs-${Date.now()}`,
        yaw: coords.yaw,
        pitch: coords.pitch,
        type,
        title: type === 'navigation' ? 'Navigate' : type === 'link' ? 'Link' : type === 'gallery' ? 'Gallery' : type === 'model3d' ? '3D Model' : 'Info',
        description: '',
      };
      updateScene(room.id, {
        hotspots: [...(room.hotspots || []), newHotspot],
      });
      onSelectHotspot(newHotspot.id);
    },
    [room, activeTool, engine, updateScene, onSelectHotspot],
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      const addItems = [
        {
          label: 'Add Navigation Hotspot',
          icon: Navigation,
          shortcut: 'N',
          onClick: () => placeHotspot(e.clientX, e.clientY),
        },
        {
          label: 'Add Info Hotspot',
          icon: Info,
          shortcut: 'F',
          onClick: () => placeHotspot(e.clientX, e.clientY),
        },
      ];
      const items = [
        ...addItems,
        { label: 'divider', divider: true },
        {
          label: 'Set as Start View',
          icon: Eye,
          onClick: () => {
            if (!room) return;
            updateScene(room.id, {
              initialYaw: (currentYaw * 180) / Math.PI,
              initialPitch: (currentPitch * 180) / Math.PI,
              initialFov: (currentFov * 180) / Math.PI,
            });
          },
        },
        {
          label: 'Reset View',
          icon: RotateCcw,
          onClick: () => {
            const v = engine.getCurrentScene()?.view?.();
            if (!v) return;
            v.setYaw(((room?.initialYaw || 0) * Math.PI) / 180);
            v.setPitch(((room?.initialPitch || 0) * Math.PI) / 180);
            v.setFov(((room?.initialFov || 75) * Math.PI) / 180);
          },
        },
      ];
      showContextMenu(e.clientX, e.clientY, items, 'Viewport');
    },
    [room, currentYaw, currentPitch, currentFov, engine, updateScene, placeHotspot, showContextMenu],
  );

  const handleClick = (e: React.MouseEvent) => {
    if (rotateModeId && !drag) {
      setRotateModeId(null);
      return;
    }
    if (activeTool === 'floor-ring') {
      const rect = containerRect();
      if (!rect || !room) return;
      const coords = engine.screenToCoordinates(e.clientX - rect.left, e.clientY - rect.top);
      if (!coords) return;
      const otherRooms = scenes.filter((s) => s.id !== room.id);
      const linkedTargets = new Set(
        (room.hotspots || []).map((h) => h.targetSceneId).filter(Boolean)
      );
      const nextUnlinked = otherRooms.find((o) => !linkedTargets.has(o.id)) || otherRooms[0];
      setFloorRingTargetId(nextUnlinked?.id || '');
      setPendingFloorRing({ yaw: coords.yaw, pitch: Math.min(coords.pitch, -0.15) });
      return;
    }
    if (activeTool === 'mattertag') {
      const rect = containerRect();
      if (!rect || !room) return;
      const coords = engine.screenToCoordinates(e.clientX - rect.left, e.clientY - rect.top);
      if (!coords) return;
      setPendingMattertag({
        yaw: coords.yaw,
        pitch: coords.pitch,
        title: 'Architectural Feature',
        description: '',
        mediaUrl: '',
        linkUrl: '',
      });
      return;
    }
    if (activeTool === 'select') {
      const hitRing = raycastFloorRing(e.clientX, e.clientY);
      if (hitRing) {
        onSelectHotspot(hitRing.id);
        setSelectedFloorRing(hitRing.id);
        return;
      }
      onSelectHotspot('');
      setSelectedFloorRing(null);
      return;
    }
    if (activeTool !== 'connect' && !TOOL_TYPES[activeTool]) return;
    if (activeTool === 'connect') {
      const rect = containerRect();
      if (!rect) return;
      const coords = engine.screenToCoordinates(e.clientX - rect.left, e.clientY - rect.top);
      if (!coords) return;
      onViewportClick?.(coords.yaw, coords.pitch);
      return;
    }
    placeHotspot(e.clientX, e.clientY);
  };

  const handleZoomIn = () => {
    const v = engine.getCurrentScene()?.view?.();
    if (!v) return;
    v.setFov(Math.max((room?.viewConstraints?.zoomMin || 30) * (Math.PI / 180), v.fov() - 0.1));
  };

  const handleZoomOut = () => {
    const v = engine.getCurrentScene()?.view?.();
    if (!v) return;
    v.setFov(Math.min((room?.viewConstraints?.zoomMax || 120) * (Math.PI / 180), v.fov() + 0.1));
  };

  const handleSetStartView = () => {
    if (!room) return;
    updateScene(room.id, {
      initialYaw: (currentYaw * 180) / Math.PI,
      initialPitch: (currentPitch * 180) / Math.PI,
      initialFov: (currentFov * 180) / Math.PI,
    });
  };

  const handleResetView = () => {
    const v = engine.getCurrentScene()?.view?.();
    if (!v || !room) return;
    v.setYaw(((room.initialYaw || 0) * Math.PI) / 180);
    v.setPitch(((room.initialPitch || 0) * Math.PI) / 180);
    v.setFov(((room.initialFov || 75) * Math.PI) / 180);
  };

  const handleCanvasDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    if (!room?.url) return;
    if (e.dataTransfer?.types?.includes('Files')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!isCanvasDragOver) setIsCanvasDragOver(true);
    }
  }, [room?.url, isCanvasDragOver]);

  const handleCanvasDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsCanvasDragOver(false);
    }
  }, []);

  const handleCanvasDrop = useCallback(async (e: React.DragEvent<HTMLDivElement>) => {
    setIsCanvasDragOver(false);
    if (!room?.url) return;
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length === 0) return;
    e.preventDefault();
    e.stopPropagation();

    const rect = containerRef.current?.getBoundingClientRect();
    const coords = rect
      ? engine.screenToCoordinates(e.clientX - rect.left, e.clientY - rect.top)
      : null;
    const baseYaw = coords?.yaw ?? 0;
    const basePitch = coords?.pitch ?? 0;

    const store = useTourStore.getState();

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const yawOffset = i * 0.14;
      const yaw = baseYaw + yawOffset;
      const pitch = basePitch;
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() || file.name;
      const modelMatch = file.name.match(/\.(ply|glb|gltf|sog|splat|spz)$/i);

      if (modelMatch) {
        const format = modelMatch[1].toLowerCase() as SpatialModelEntry['format'];
        const uploaded = await uploadPanoramaFile(file, { folder: 'models' });
        const modelUrl = uploaded.url || URL.createObjectURL(file);
        const modelEntry: SpatialModelEntry = {
          id: `model_${Date.now()}_${i}`,
          name: cleanName,
          fileName: file.name,
          format,
          url: modelUrl,
        };
        const existingModels = useTourStore.getState().tourSettings.spatialModels || [];
        store.updateTourSettings({
          spatialModels: [...existingModels.filter((m) => m.fileName !== file.name), modelEntry],
        });
        const serviceTarget = format === 'glb' || format === 'gltf' ? 'webxr' : 'vizsplat';
        const created = store.addHotspot(room.id, {
          type: 'navigation',
          targetType: 'model',
          spatialServiceTarget: serviceTarget,
          targetService: serviceTarget,
          targetAssetUrl: modelUrl,
          modelUrl,
          modelFormat: format,
          yaw,
          pitch,
          title: cleanName,
          description: `3D ${format.toUpperCase()} model hotspot`,
          style: 'pin',
        });
        onSelectHotspot(created.id);
        setPopoverOpen(true);
        toast.success(`Placed 3D ${format.toUpperCase()} hotspot "${cleanName}"`);
        continue;
      }

      if (file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(file.name)) {
        const previewUrl = URL.createObjectURL(file);
        const targetRoom = store.addRoom({
          name: cleanName,
          type: '360',
          url: previewUrl,
          thumbnailUrl: previewUrl,
          initialYaw: 0,
          initialPitch: 0,
          initialFov: 75,
          hotspots: [],
        });

        const created = store.addHotspot(room.id, {
          type: 'navigation',
          targetType: 'room',
          targetSceneId: targetRoom.id,
          yaw,
          pitch,
          title: cleanName,
          style: 'floor_ring',
        });

        let reverseYaw = yaw + Math.PI;
        while (reverseYaw > Math.PI) reverseYaw -= Math.PI * 2;
        while (reverseYaw < -Math.PI) reverseYaw += Math.PI * 2;
        store.addHotspot(targetRoom.id, {
          type: 'navigation',
          targetType: 'room',
          targetSceneId: room.id,
          yaw: reverseYaw,
          pitch: Math.max(-0.45, Math.min(0.2, pitch)),
          title: `Back to ${room.name || 'Previous Room'}`,
          style: 'floor_ring',
        });

        onSelectHotspot(created.id);
        setPopoverOpen(true);
        toast.success(`Created "${cleanName}" with auto-return link`);

        void (async () => {
          try {
            const uploaded = await uploadPanoramaFile(file);
            const finalUrl = uploaded.url || previewUrl;
            const thumb = await generate16x9ThumbnailDataUrl(finalUrl).catch(() => finalUrl);
            useTourStore.getState().updateScene(targetRoom.id, {
              url: finalUrl,
              thumbnailUrl: thumb || finalUrl,
            });
            if (uploaded.url && uploaded.url !== previewUrl) {
              URL.revokeObjectURL(previewUrl);
            }
          } catch {
            // Keep previewUrl if upload fails offline
          }
        })();
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, engine, onSelectHotspot]);

  useEffect(() => {
    const listener = (e: Event) => {
      const detail = (e as CustomEvent<{ yaw?: number; pitch?: number; fov?: number }>).detail;
      if (!detail) return;
      engine.lookTo(detail.yaw ?? 0, detail.pitch ?? 0, detail.fov);
    };
    window.addEventListener('viztr:look-to', listener);
    return () => window.removeEventListener('viztr:look-to', listener);
  }, [engine]);

  if (engine.error) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#131314]">
        <div className="text-center">
          <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
          <p className="text-sm font-mono text-[#71717A]">{engine.error}</p>
        </div>
      </div>
    );
  }

  const handleEmptyFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const imageFiles = Array.from(files).filter(
      (f) => f.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(f.name)
    );
    if (imageFiles.length === 0) return;

    const addRoom = useTourStore.getState().addRoom;
    await Promise.all(
      imageFiles.map(async (file, idx) => {
        const previewUrl = URL.createObjectURL(file);
        const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
        let targetRoomId: string | undefined = room?.id;
        if (idx === 0 && room) {
          updateScene(room.id, { url: previewUrl, thumbnailUrl: previewUrl });
        } else {
          targetRoomId = addRoom({
            name: cleanName || `Room ${String(idx + 1).padStart(2, '0')}`,
            type: '360',
            url: previewUrl,
            thumbnailUrl: previewUrl,
            initialYaw: 0,
            initialPitch: 0,
            initialFov: 75,
            hotspots: [],
          }).id;
        }
        try {
          const uploaded = await uploadPanoramaFile(file);
          const cdnUrl = uploaded.url || previewUrl;
          if (targetRoomId) {
            updateScene(targetRoomId, { url: cdnUrl, thumbnailUrl: cdnUrl });
          }
        } catch (err) {
          toast.error(err instanceof Error ? err.message : `Upload failed for ${file.name}`);
        } finally {
          URL.revokeObjectURL(previewUrl);
        }
      })
    );
  };

  return (
    <div
      className="relative w-full h-full bg-black"
      onDragOver={handleCanvasDragOver}
      onDragLeave={handleCanvasDragLeave}
      onDrop={(e) => {
        void handleCanvasDrop(e);
      }}
    >
      {isCanvasDragOver && (
        <div className="pointer-events-none absolute inset-3 z-40 rounded-xl border-2 border-dashed border-[#38bdf8] bg-[#38bdf8]/10 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2">
          <Package className="w-8 h-8 text-[#38bdf8]" />
          <p className="text-xs font-mono font-semibold text-white">
            Drop 360° Image or 3D Model (.glb, .splat, .ply, .sog) to place Hotspot
          </p>
        </div>
      )}
      <div
        ref={containerRef}
        className={`absolute inset-0 ${
          activeTool === 'floor-ring' || activeTool === 'mattertag' ? 'cursor-crosshair' : ''
        }`}
        onContextMenu={handleContextMenu}
        onClick={handleClick}
        onPointerMove={(e) => {
          if (activeTool === 'select' && !isDragging) {
            const hit = raycastFloorRing(e.clientX, e.clientY);
            setHoveredFloorRing(hit?.id ?? null);
          }
        }}
        onPointerLeave={() => setHoveredFloorRing(null)}
        onMouseDown={() => setIsDragging(true)}
        onMouseUp={() => setIsDragging(false)}
      />

      {!room?.url && (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void handleEmptyFiles(e.dataTransfer.files);
          }}
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#131314]/95 p-6"
        >
          <div className="max-w-md w-full rounded-2xl border-2 border-dashed border-[#63D7E8]/40 bg-[#090d16]/90 p-8 text-center space-y-4">
            <Image className="w-10 h-10 text-[#63D7E8] mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-display font-semibold text-white">
                Drag &amp; drop 360° Equirectangular JPG/PNG here, or click to browse
              </p>
              <p className="text-xs font-mono text-[#929BA4]">
                Instant local preview with automatic cloud media sync
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <label className="px-4 py-2 rounded-xl bg-[#63D7E8] hover:bg-[#82E2F0] text-[#090d16] text-xs font-bold cursor-pointer transition-colors">
                <span>Browse 360° Files</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => void handleEmptyFiles(e.target.files)}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  const store = useTourStore.getState();
                  const room0Id = room
                    ? room.id
                    : store.addRoom({
                        name: 'Room 00 (Living Gallery)',
                        type: '360',
                        url: '/images/viztr/hero-pavilion.jpg',
                        thumbnailUrl: '/images/viztr/hero-pavilion.jpg',
                        initialYaw: 0,
                        initialPitch: 0,
                        initialFov: 75,
                        hotspots: [],
                      }).id;
                  if (room) {
                    updateScene(room.id, {
                      name: 'Room 00 (Living Gallery)',
                      url: '/images/viztr/hero-pavilion.jpg',
                      thumbnailUrl: '/images/viztr/hero-pavilion.jpg',
                    });
                  }
                  const room1Id = store.addRoom({
                    name: 'Room 01 (Master Suite)',
                    type: '360',
                    url: '/images/viztr/studio-interior.jpg',
                    thumbnailUrl: '/images/viztr/studio-interior.jpg',
                    initialYaw: 0,
                    initialPitch: 0,
                    initialFov: 75,
                    hotspots: [
                      {
                        id: `hs-back-${Date.now()}`,
                        type: 'navigation',
                        yaw: 180,
                        pitch: -10,
                        targetSceneId: room0Id,
                        label: 'Return to Living Gallery',
                      },
                    ],
                  }).id;
                  store.addHotspot(room0Id, {
                    type: 'navigation',
                    yaw: 24,
                    pitch: -12,
                    targetSceneId: room1Id,
                    label: 'Enter Master Suite',
                  });
                  onNavigateToRoom?.(room0Id);
                  toast.success('Loaded 2-room Sample Villa with linked floor waypoint.');
                }}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-mono text-[#dbfcff] cursor-pointer transition-colors"
              >
                Load Sample Villa Panorama
              </button>
            </div>
          </div>
        </div>
      )}

      {engine.loading && !forceOverlayDismissed && (
        <div className="absolute inset-0 bg-[#131314] flex items-center justify-center">
          <div className="text-xs font-mono text-[#dbfcff] animate-pulse">Loading panorama…</div>
        </div>
      )}

      {!engine.loading && engine.error && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-amber-950/90 border border-amber-500/40 text-amber-200 text-xs font-mono flex items-center gap-2.5 shadow-lg">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Asset {room?.url} not found on server — Click to upload or select replacement.
          </span>
        </div>
      )}

      {(room?.hotspots || []).map((hs, idx) => {
        const p = projected[hs.id];
        if (!p) return null;
        const Icon = HOTSPOT_ICONS[hs.type] || MapPin;
        const isSelected = selectedHotspotId === hs.id;

        return (
          <React.Fragment key={hs.id}>
            <div
              className={`absolute transform -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-all ${
                isSelected ? 'scale-125 z-10' : 'hover:scale-110'
              }${rotateModeId === hs.id ? ' cursor-ew-resize' : ''}`}
              style={{ left: p.x, top: p.y }}
              onMouseDown={(e) => {
                if (rotateModeId !== hs.id) return;
                e.stopPropagation();
                dragMovedRef.current = false;
                dragRef.current = {
                  id: hs.id,
                  startX: e.clientX,
                  startRotation: hs.rotation ?? 0,
                };
                previewRef.current = hs.rotation ?? 0;
                setDrag({ id: hs.id, preview: hs.rotation ?? 0 });
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (dragMovedRef.current) {
                  dragMovedRef.current = false;
                  return;
                }
                if (rotateModeId === hs.id) {
                  setRotateModeId(null);
                  return;
                }
                setRotateModeId(null);
                onSelectHotspot(hs.id);
                setPopoverOpen(false);
                setRadialOpen(true);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onSelectHotspot(hs.id);
                setRadialOpen(false);
                setPopoverOpen(true);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                showContextMenu(e.clientX, e.clientY, [
                  { label: 'Edit', icon: Eye, onClick: () => onSelectHotspot(hs.id) },
                  { label: 'divider', divider: true },
                  {
                    label: 'Delete',
                    icon: () => null,
                    danger: true,
                    onClick: () => {
                      if (!room) return;
                      updateScene(room.id, {
                        hotspots: room.hotspots.filter((h) => h.id !== hs.id),
                      });
                      onSelectHotspot('');
                    },
                  },
                ]);
              }}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center shadow-lg ${
                  isSelected
                    ? 'bg-[#dbfcff] text-black'
                    : hs.type === 'link' || hs.type === 'navigation'
                    ? 'bg-amber-500 text-white'
                    : 'bg-white/90 text-[#131314]'
                }`}
                style={{ transform: `rotate(${drag && drag.id === hs.id ? drag.preview : hs.rotation ?? 0}deg)` }}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span className="absolute left-full top-1/2 -translate-y-1/2 ml-1 px-1.5 py-0.5 rounded bg-[#201f20] border border-[#353436] text-[9px] font-mono text-white whitespace-nowrap">
                {String(idx + 1).padStart(2, '0')}
              </span>
              {isSelected && (
                <div className="absolute top-full left-1/2 transform -translate-x-1/2 mt-1 px-2 py-0.5 rounded bg-[#131314] text-[9px] font-mono text-white whitespace-nowrap">
                  {hs.title || hs.type}
                </div>
              )}
              {rotateModeId === hs.id && (
                <div className="absolute top-full left-1/2 transform -translate-x-1/2 mt-6 px-2 py-0.5 rounded bg-[#dbfcff] text-[9px] font-mono text-black whitespace-nowrap">
                  {Math.round(drag && drag.id === hs.id ? drag.preview : hs.rotation ?? 0)}°
                </div>
              )}
            </div>
            {isSelected && radialOpen && (
              <HotspotRadialMenu
                x={p.x}
                y={p.y}
                hotspot={hs}
                onEnter={() => {
                  if (!hs.targetSceneId) return;
                  setRadialOpen(false);
                  onSelectHotspot('');
                  onNavigateToRoom?.(hs.targetSceneId);
                }}
                onRotate={() => {
                  setRadialOpen(false);
                  setRotateModeId(hs.id);
                }}
                onDelete={() => {
                  setRadialOpen(false);
                  deleteHotspot(roomId, hs.id);
                  onSelectHotspot('');
                }}
                onEdit={() => {
                  setRadialOpen(false);
                  setPopoverOpen(true);
                }}
                onClose={() => setRadialOpen(false)}
              />
            )}
            {isSelected && popoverOpen && (
              <HotspotSettingsPopover
                x={p.x}
                y={p.y}
                badge={String(idx + 1).padStart(2, '0')}
                roomId={roomId}
                hotspot={hs}
                viewport={{
                  width: containerRef.current?.getBoundingClientRect().width ?? 0,
                  height: containerRef.current?.getBoundingClientRect().height ?? 0,
                }}
                onUpdate={(patch) => updateHotspot(roomId, hs.id, patch)}
                onClose={() => setPopoverOpen(false)}
              />
            )}
          </React.Fragment>
        );
      })}

      <div className="absolute top-3 left-3 flex flex-col gap-1">
        <button
          onClick={handleZoomIn}
          className="w-8 h-8 rounded bg-[#131314]/80 backdrop-blur-sm flex items-center justify-center hover:bg-[#353436] transition-colors cursor-pointer"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4 text-white" />
        </button>
        <button
          onClick={handleZoomOut}
          className="w-8 h-8 rounded bg-[#131314]/80 backdrop-blur-sm flex items-center justify-center hover:bg-[#353436] transition-colors cursor-pointer"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4 text-white" />
        </button>
        <button
          onClick={handleSetStartView}
          className="w-8 h-8 rounded bg-[#131314]/80 backdrop-blur-sm flex items-center justify-center hover:bg-[#353436] transition-colors cursor-pointer"
          title="Set Start View (S)"
        >
          <Eye className="w-4 h-4 text-white" />
        </button>
        <button
          onClick={handleResetView}
          className="w-8 h-8 rounded bg-[#131314]/80 backdrop-blur-sm flex items-center justify-center hover:bg-[#353436] transition-colors cursor-pointer"
          title="Reset View"
        >
          <RotateCcw className="w-4 h-4 text-white" />
        </button>
      </div>

      <div className="absolute bottom-3 left-3 bg-[#131314]/80 backdrop-blur-sm rounded px-2 py-1 text-[10px] font-mono text-[#71717A]">
        Yaw: {((currentYaw * 180) / Math.PI).toFixed(1)}° | Pitch:{' '}
        {((currentPitch * 180) / Math.PI).toFixed(1)}° | FOV:{' '}
        {((currentFov * 180) / Math.PI).toFixed(1)}°
      </div>

      {TOOL_TYPES[activeTool] && (
        <div className="absolute bottom-3 left-1/2 transform -translate-x-1/2 bg-[#dbfcff]/20 backdrop-blur-sm rounded px-3 py-1.5 text-xs font-mono text-[#dbfcff]">
          Click to place {TOOL_TYPES[activeTool]} hotspot
        </div>
      )}

      {activeTool === 'connect' && (
        <div className="absolute bottom-3 left-1/2 transform -translate-x-1/2 bg-[#3B82F6]/20 backdrop-blur-sm rounded px-3 py-1.5 text-xs font-mono text-[#3B82F6]">
          Click to set connection origin, then choose target room
        </div>
      )}

      {activeTool === 'floor-ring' && (
        <div className="absolute bottom-3 left-1/2 transform -translate-x-1/2 bg-[#63D7E8]/20 backdrop-blur-sm rounded px-3 py-1.5 text-xs font-mono text-[#63D7E8]">
          Click on the floor to stamp a Floor Ring waypoint
        </div>
      )}

      {activeTool === 'mattertag' && (
        <div className="absolute bottom-3 left-1/2 transform -translate-x-1/2 bg-[#63D7E8]/20 backdrop-blur-sm rounded px-3 py-1.5 text-xs font-mono text-[#63D7E8]">
          Click anywhere on the panorama to place a 3D Mattertag
        </div>
      )}

      {/* Floor Ring Target Room Modal */}
      {pendingFloorRing && room && (
        <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#63D7E8]/40 bg-[#0d1424] p-5 space-y-4 text-xs text-white shadow-2xl">
            <div className="font-display text-sm font-bold text-[#63D7E8]">
              Link Floor Ring Waypoint
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono text-[#929BA4]">Target Room</label>
              <select
                value={floorRingTargetId}
                onChange={(e) => setFloorRingTargetId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#090d16] border border-white/15 text-white font-mono"
              >
                {scenes
                  .filter((s) => s.id !== room.id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name || s.id}
                    </option>
                  ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-[#D5DDE3] cursor-pointer">
              <input
                type="checkbox"
                checked={floorRingReciprocal}
                onChange={(e) => setFloorRingReciprocal(e.target.checked)}
                className="accent-[#63D7E8]"
              />
              <span>Create reciprocal return ring in target room</span>
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingFloorRing(null)}
                className="px-3 py-1.5 rounded-lg border border-white/15 text-[#929BA4] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!floorRingTargetId) {
                    setPendingFloorRing(null);
                    return;
                  }
                  const target = scenes.find((s) => s.id === floorRingTargetId);
                  const newId = `ring-${Date.now()}`;
                  const forwardHotspot: TourHotspot = {
                    id: newId,
                    type: 'navigation',
                    yaw: pendingFloorRing.yaw,
                    pitch: pendingFloorRing.pitch,
                    targetSceneId: floorRingTargetId,
                    label: `To ${target?.name || floorRingTargetId}`,
                  };
                  updateScene(room.id, {
                    hotspots: [...(room.hotspots || []), forwardHotspot],
                  });
                  if (floorRingReciprocal && target) {
                    const reverseYaw = (pendingFloorRing.yaw + Math.PI) % (2 * Math.PI);
                    const backHotspot: TourHotspot = {
                      id: `ring-back-${Date.now()}`,
                      type: 'navigation',
                      yaw: reverseYaw,
                      pitch: pendingFloorRing.pitch,
                      targetSceneId: room.id,
                      label: `To ${room.name || room.id}`,
                    };
                    updateScene(target.id, {
                      hotspots: [...(target.hotspots || []), backHotspot],
                    });
                  }
                  onSelectHotspot(newId);
                  setPendingFloorRing(null);
                  toast.success(`Linked floor ring to ${target?.name || floorRingTargetId}`);
                }}
                className="px-4 py-1.5 rounded-lg bg-[#63D7E8] text-[#090d16] font-bold cursor-pointer"
              >
                Place Floor Ring
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mattertag Inspector Modal */}
      {pendingMattertag && room && (
        <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#63D7E8]/40 bg-[#0d1424] p-5 space-y-3 text-xs text-white shadow-2xl">
            <div className="font-display text-sm font-bold text-[#63D7E8]">
              Mattertag Hotspot Inspector
            </div>
            <input
              type="text"
              value={pendingMattertag.title}
              onChange={(e) =>
                setPendingMattertag({ ...pendingMattertag, title: e.target.value })
              }
              placeholder="Title (e.g. Custom Millwork Island)"
              className="w-full px-3 py-2 rounded-lg bg-[#090d16] border border-white/15 text-white"
            />
            <textarea
              rows={3}
              value={pendingMattertag.description}
              onChange={(e) =>
                setPendingMattertag({ ...pendingMattertag, description: e.target.value })
              }
              placeholder="Description / Architectural details"
              className="w-full px-3 py-2 rounded-lg bg-[#090d16] border border-white/15 text-white"
            />
            <input
              type="text"
              value={pendingMattertag.mediaUrl}
              onChange={(e) =>
                setPendingMattertag({ ...pendingMattertag, mediaUrl: e.target.value })
              }
              placeholder="Media Attachment URL (Image / MP4)"
              className="w-full px-3 py-2 rounded-lg bg-[#090d16] border border-white/15 text-white font-mono"
            />
            <input
              type="text"
              value={pendingMattertag.linkUrl}
              onChange={(e) =>
                setPendingMattertag({ ...pendingMattertag, linkUrl: e.target.value })
              }
              placeholder="External CTA Link URL"
              className="w-full px-3 py-2 rounded-lg bg-[#090d16] border border-white/15 text-white font-mono"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingMattertag(null)}
                className="px-3 py-1.5 rounded-lg border border-white/15 text-[#929BA4] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const tagId = `tag-${Date.now()}`;
                  const tagHotspot: TourHotspot = {
                    id: tagId,
                    type: 'info',
                    yaw: pendingMattertag.yaw,
                    pitch: pendingMattertag.pitch,
                    title: pendingMattertag.title.trim() || 'Architectural Feature',
                    label: pendingMattertag.title.trim() || 'Architectural Feature',
                    description: pendingMattertag.description.trim(),
                    imageUrl: pendingMattertag.mediaUrl.trim() || undefined,
                    url: pendingMattertag.linkUrl.trim() || undefined,
                  };
                  updateScene(room.id, {
                    hotspots: [...(room.hotspots || []), tagHotspot],
                  });
                  onSelectHotspot(tagId);
                  setPendingMattertag(null);
                  toast.success(`Placed Mattertag "${tagHotspot.title}"`);
                }}
                className="px-4 py-1.5 rounded-lg bg-[#63D7E8] text-[#090d16] font-bold cursor-pointer"
              >
                Save Mattertag
              </button>
            </div>
          </div>
        </div>
      )}

      {room && (
        <div className="absolute top-3 right-3 bg-[#131314]/80 backdrop-blur-sm rounded px-2 py-1 text-[10px] font-mono text-[#71717A]">
          {room.name || 'Untitled Room'}
        </div>
      )}
    </div>
  );
}
