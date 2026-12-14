'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Cloud,
  FolderOpen,
  HardDrive,
  Loader2,
  Link2,
  Play,
  RefreshCw,
  SlidersHorizontal,
  UploadCloud,
  X,
} from 'lucide-react';
import { tourToast as toast } from '@/lib/tourToast';
import { useTourStore, type TourScene } from '@/lib/tourClientStore';
import { DEFAULT_SPATIAL_NAVIGATION_CONFIG } from '@/lib/xr/three-panorama-engine';
import { NavigationTuningPopover } from '@/components/spatial/NavigationTuningPopover';
import { autoLinkRooms, isCuratedHighlightRoom, sanitizeRoomDisplayName } from '@/lib/tour-builder/auto-link';
import {
  clearLocalDirectoryHandle,
  createLocalObjectUrlPool,
  getLocalDirectoryHandle,
  promoteLocalWorkspaceToRelease,
  saveLocalDirectoryHandle,
  saveLocalWorkspaceDraft,
  scanLocalFileList,
  scanLocalPano2VrDirectory,
  verifyDirectoryPermission,
  type LocalFileEntry,
  type LocalPromotionProgress,
  type LocalWorkspaceScanResult,
  type StoredLocalWorkspace,
} from '@/lib/xr/local-workspace-idb';
import { smartMergePanoNodesIntoScenes } from '@/lib/xr/pano-smart-merge';
import {
  SPATIAL_BUNDLE_SERVICES,
  SPATIAL_BUNDLE_SERVICE_ORDER,
  type Pano2VrParsedNode,
  type SpatialBundleServiceKey,
  type SpatialProjectRecord,
} from '@/lib/spatial/types';

interface SpatialWorkspaceStripProps {
  initialProjectId?: string;
  onSelectedProjectChange?: (project: SpatialProjectRecord | null) => void;
  onLocalModeChange?: (info: {
    activeFolder: string | null;
    openPromoteModal: () => void;
  }) => void;
}

function formatUtcShort(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    }) + ' UTC';
  } catch {
    return '';
  }
}

function formatMb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SpatialWorkspaceStrip({
  initialProjectId,
  onSelectedProjectChange,
  onLocalModeChange,
}: SpatialWorkspaceStripProps) {
  const scenes = useTourStore((s) => s.scenes);
  const tourSettings = useTourStore((s) => s.tourSettings);
  const setScenes = useTourStore((s) => s.setScenes);
  const setCurrentScene = useTourStore((s) => s.setCurrentScene);
  const updateTourSettings = useTourStore((s) => s.updateTourSettings);
  const [tuningOpen, setTuningOpen] = useState(false);

  const [projects, setProjects] = useState<SpatialProjectRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(initialProjectId || '');
  const [syncing, setSyncing] = useState(false);
  const [connectingLocal, setConnectingLocal] = useState(false);
  const [savedWorkspace, setSavedWorkspace] = useState<StoredLocalWorkspace | null>(null);
  const [activeLocalFolder, setActiveLocalFolder] = useState<string | null>(null);
  const [activeScan, setActiveScan] = useState<LocalWorkspaceScanResult | null>(null);
  const [promoteModalOpen, setPromoteModalOpen] = useState(false);
  const [promoting, setPromoting] = useState(false);
  const [promotionProgress, setPromotionProgress] = useState<LocalPromotionProgress | null>(null);
  const [skipUiBloatOnPromote, setSkipUiBloatOnPromote] = useState(true);
  const [includeIndexHtmlOnPromote, setIncludeIndexHtmlOnPromote] = useState(true);

  const objectPoolRef = useRef<ReturnType<typeof createLocalObjectUrlPool> | null>(null);
  const activeHandleRef = useRef<FileSystemDirectoryHandle | null>(null);
  const activeFileMapRef = useRef<Map<string, LocalFileEntry> | null>(null);
  const fallbackFolderInputRef = useRef<HTMLInputElement | null>(null);
  const lastHydratedProjectRef = useRef<string>('');

  const setFallbackInputRef = useCallback((el: HTMLInputElement | null) => {
    fallbackFolderInputRef.current = el;
    if (el) {
      el.setAttribute('webkitdirectory', '');
      el.setAttribute('directory', '');
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/spatial/projects', {
      headers: { 'X-VizTR-Operator': 'superadmin' },
    })
      .then((r) => r.json())
      .then((j) => {
        const rawList = j?.projects || j?.data;
        if (!active || !j?.success || !Array.isArray(rawList)) return;
        const list = rawList as SpatialProjectRecord[];
        setProjects(list);
        const hasMatch = list.some(
          (p) => p.id === selectedProjectId || p.slug === selectedProjectId
        );
        if ((!selectedProjectId || !hasMatch) && list.length > 0) {
          const preferred =
            list.find((p) => Boolean(p.activeBundle)) || list[0];
          setSelectedProjectId(preferred.id);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedProjectId]);

  const selectedProject = useMemo(
    () =>
      projects.find(
        (p) => p.id === selectedProjectId || p.slug === selectedProjectId
      ) || null,
    [projects, selectedProjectId]
  );

  useEffect(() => {
    onSelectedProjectChange?.(selectedProject);
  }, [selectedProject, onSelectedProjectChange]);

  // Load saved IndexedDB handle/draft metadata for the selected project
  useEffect(() => {
    const key = selectedProject?.id || selectedProjectId || 'default';
    let cancelled = false;
    void getLocalDirectoryHandle(key).then((rec) => {
      if (cancelled) return;
      if (rec?.folderName && rec.handle) {
        setSavedWorkspace(rec);
      } else {
        setSavedWorkspace(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedProject?.id, selectedProjectId]);

  // Debounced auto-save of Tour Builder draft snapshot to IndexedDB while in Local Directory mode
  useEffect(() => {
    if (!activeLocalFolder) return;
    const key = selectedProject?.id || selectedProjectId || 'default';
    const timer = window.setTimeout(() => {
      // Strip ephemeral blob: URLs before persisting snapshot so resumed sessions re-resolve cleanly
      const sanitizedScenes = scenes.map((s) => ({
        ...s,
        url: s.url?.startsWith('blob:') ? '' : s.url,
        imageUrl: s.imageUrl?.startsWith('blob:') ? '' : s.imageUrl,
        thumbnailUrl: s.thumbnailUrl?.startsWith('blob:') ? '' : s.thumbnailUrl,
      }));
      void saveLocalWorkspaceDraft(
        key,
        {
          scenes: sanitizedScenes,
          tourSettings: tourSettings as Record<string, unknown>,
          enabledServices: selectedProject?.activeBundle?.enabledServices,
          updatedAt: new Date().toISOString(),
        },
        {
          folderName: activeLocalFolder,
          lastPanoXmlModified: activeScan?.panoXmlModified ?? null,
        }
      );
    }, 900);
    return () => window.clearTimeout(timer);
  }, [
    activeLocalFolder,
    activeScan?.panoXmlModified,
    scenes,
    tourSettings,
    selectedProject?.id,
    selectedProject?.activeBundle?.enabledServices,
    selectedProjectId,
  ]);

  useEffect(() => {
    return () => {
      objectPoolRef.current?.revokeAll();
      if (typeof window !== 'undefined') {
        delete (window as unknown as { __viztrLocalTileResolver?: unknown }).__viztrLocalTileResolver;
      }
    };
  }, []);

  const openPromoteModal = useCallback(() => {
    setPromotionProgress(null);
    setPromoteModalOpen(true);
  }, []);

  useEffect(() => {
    onLocalModeChange?.({
      activeFolder: activeLocalFolder,
      openPromoteModal,
    });
  }, [activeLocalFolder, openPromoteModal, onLocalModeChange]);

  const hasLocalScenes = useMemo(
    () => Boolean(activeLocalFolder) || scenes.some((s) => s.sourceKind === 'local_directory'),
    [activeLocalFolder, scenes]
  );

  // Hydrate persisted syncedTourState when user explicitly switches to a project
  const handleSelectProject = useCallback(
    async (nextProjectId: string) => {
      setSelectedProjectId(nextProjectId);
      const nextProj = projects.find((p) => p.id === nextProjectId || p.slug === nextProjectId);
      if (typeof window !== 'undefined' && nextProj) {
        try {
          const url = new URL(window.location.href);
          url.searchParams.set('project', nextProj.id);
          url.searchParams.set('tour', nextProj.slug);
          window.history.replaceState({}, '', url.toString());
        } catch {
          // Ignore history errors
        }
      }
      if (!nextProj || lastHydratedProjectRef.current === nextProj.id) return;
      lastHydratedProjectRef.current = nextProj.id;
      try {
        const res = await fetch(`/api/spatial/projects/${encodeURIComponent(nextProj.id)}/tour-sync`, {
          headers: { 'X-VizTR-Operator': 'superadmin' },
        });
        const json = (await res.json()) as {
          success?: boolean;
          data?: {
            syncedTourState?: {
              scenes?: TourScene[];
              tourSettings?: Record<string, unknown>;
            } | null;
          };
        };
        const savedScenes = json?.data?.syncedTourState?.scenes;
        if (json?.success && Array.isArray(savedScenes) && savedScenes.length > 0) {
          setScenes(savedScenes);
          if (json.data?.syncedTourState?.tourSettings) {
            updateTourSettings(json.data.syncedTourState.tourSettings);
          }
          toast.info(`Loaded ${savedScenes.length} saved room(s) for ${nextProj.title}.`);
        }
      } catch {
        // Non-blocking project switch
      }
    },
    [projects, setScenes, updateTourSettings]
  );

  const handleSyncFromRelease = useCallback(async () => {
    if (!selectedProject) {
      toast.error('Select a Spatial Project first.');
      return;
    }

    const currentState = useTourStore.getState();
    const currentScenes = currentState.scenes;
    const currentSettings = currentState.tourSettings;

    setSyncing(true);
    try {
      // If no rooms are loaded yet, first check if the selected project has cloud Pano2VR nodes to pull
      if (currentScenes.length === 0) {
        const pullRes = await fetch(
          `/api/spatial/tour-sync?projectId=${encodeURIComponent(selectedProject.id)}`,
          {
            headers: { 'X-VizTR-Operator': 'superadmin' },
          }
        );
        const pullJson = (await pullRes.json().catch(() => null)) as {
          success?: boolean;
          data?: {
            activeBundle?: { bundleReleaseUrl?: string } | null;
            panoNodes?: Pano2VrParsedNode[];
            disabledNodeIds?: string[];
          };
        } | null;

        const panoNodes = pullJson?.data?.panoNodes || [];
        if (pullRes.ok && pullJson?.success && panoNodes.length > 0) {
          const baseUrl = (pullJson.data?.activeBundle?.bundleReleaseUrl || '').replace(/\/[^/]*$/, '');
          const merged = smartMergePanoNodesIntoScenes({
            existingScenes: [],
            panoNodes,
            disabledNodeIds: pullJson.data?.disabledNodeIds || [],
            baseUrl,
            sourceKind: 'cloud_release',
          });
          setScenes(merged);
          toast.success(`Smart-merged ${panoNodes.length} Pano2VR room(s) from ${selectedProject.title}.`);
          return;
        }

        toast.warning('Add or load at least 1 panorama room before syncing a release');
        return;
      }

      // Push active rooms, hotspots, floorplan, and reticle physics settings to POST /api/spatial/tour-sync
      const sanitizedRooms = currentScenes.map((scene) => ({
        ...scene,
        url: scene.url?.startsWith('blob:') ? '' : scene.url,
        imageUrl: scene.imageUrl?.startsWith('blob:') ? '' : scene.imageUrl,
        thumbnailUrl: scene.thumbnailUrl?.startsWith('blob:') ? '' : scene.thumbnailUrl,
        hotspots: Array.isArray(scene.hotspots) ? scene.hotspots : [],
      }));

      const totalHotspots = sanitizedRooms.reduce(
        (sum, room) => sum + (Array.isArray(room.hotspots) ? room.hotspots.length : 0),
        0
      );

      const floorplanPayload = {
        floorplanImageUrl: currentSettings.floorplanImageUrl || null,
        floorplans: Array.isArray(currentSettings.floorplans) ? currentSettings.floorplans : [],
        showFloorplan: Boolean(currentSettings.showFloorplan),
        roomPins: sanitizedRooms
          .filter((r) => Boolean(r.floorplanPin))
          .map((r) => ({ roomId: r.id, name: r.name, pin: r.floorplanPin })),
      };

      const reticlePhysics = {
        ...DEFAULT_SPATIAL_NAVIGATION_CONFIG,
        ...(currentSettings.navigationConfig || {}),
      };

      const syncRes = await fetch('/api/spatial/tour-sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-VizTR-Operator': 'superadmin',
        },
        body: JSON.stringify({
          projectId: selectedProject.id,
          slug: selectedProject.slug,
          rooms: sanitizedRooms,
          floorplan: floorplanPayload,
          navigationConfig: reticlePhysics,
          tourSettings: {
            ...currentSettings,
            navigationConfig: reticlePhysics,
          },
          tourState: {
            scenes: sanitizedRooms,
            tourSettings: {
              ...currentSettings,
              navigationConfig: reticlePhysics,
            },
            floorplan: floorplanPayload,
            updatedAt: new Date().toISOString(),
            source: activeLocalFolder ? 'local_folder_sync' : 'tour_builder_sync',
          },
        }),
      });

      const syncJson = (await syncRes.json().catch(() => null)) as {
        success?: boolean;
        error?: string;
        syncedRoomCount?: number;
      } | null;

      if (!syncRes.ok || !syncJson?.success) {
        throw new Error(syncJson?.error || 'Failed to sync release with Spatial Project.');
      }

      toast.success(
        `Synced ${sanitizedRooms.length} room${sanitizedRooms.length === 1 ? '' : 's'} (${totalHotspots} hotspot${totalHotspots === 1 ? '' : 's'}, floorplan & reticle physics) to ${selectedProject.title}`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Spatial sync failed.');
    } finally {
      setSyncing(false);
    }
  }, [activeLocalFolder, selectedProject, setScenes]);

  const applyScannedLocalWorkspace = useCallback(
    async (
      scan: LocalWorkspaceScanResult,
      opts?: {
        restoredDraft?: StoredLocalWorkspace['draftSnapshot'];
        previousPanoModified?: number | null;
      }
    ) => {
      objectPoolRef.current?.revokeAll();
      const pool = createLocalObjectUrlPool(scan.fileMap);
      objectPoolRef.current = pool;
      activeFileMapRef.current = scan.fileMap;
      setActiveScan(scan);

      if (typeof window !== 'undefined') {
        (
          window as unknown as {
            __viztrLocalTileResolver?: (rel: string) => Promise<string>;
          }
        ).__viztrLocalTileResolver = (rel: string) => pool.resolveUrl(rel);
      }

      // Restore saved draft snapshot first (if resuming a previous session) before Smart Merge
      let baseScenes: TourScene[] = useTourStore.getState().scenes;
      if (
        opts?.restoredDraft &&
        Array.isArray(opts.restoredDraft.scenes) &&
        opts.restoredDraft.scenes.length > 0
      ) {
        baseScenes = opts.restoredDraft.scenes as TourScene[];
        if (opts.restoredDraft.tourSettings) {
          updateTourSettings(opts.restoredDraft.tourSettings);
        }
      }

      if (scan.panoNodes.length > 0) {
        const discoveredModels = await Promise.all(
          scan.modelEntries.map(async (m, idx) => {
            const url = await pool.resolveUrl(m.relativePath);
            return {
              id: `model-${idx}-${m.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
              name: m.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
              fileName: m.fileName,
              format: m.format,
              url,
            };
          })
        );
        const validModels = discoveredModels.filter((m) => Boolean(m.url));
        if (validModels.length > 0) {
          updateTourSettings({ spatialModels: validModels });
        }

        const merged = smartMergePanoNodesIntoScenes({
          existingScenes: baseScenes,
          panoNodes: scan.panoNodes,
          sourceKind: 'local_directory',
          spatialModels: validModels,
          linkedSpatialAssets: {
            splat: scan.detectedAssets.splatFiles[0] || '',
            glb: scan.detectedAssets.glbFiles[0] || '',
            usdz: scan.detectedAssets.usdzFiles[0] || '',
          },
        });
        const resolvedWithLocalThumbs = await Promise.all(
          merged.map(async (s) => {
            if (
              s.sourceKind !== 'local_directory' ||
              !s.thumbnailUrl ||
              s.thumbnailUrl.startsWith('blob:') ||
              s.thumbnailUrl.startsWith('/')
            ) {
              return s;
            }
            const blobUrl = await pool.resolveUrl(s.thumbnailUrl);
            return blobUrl ? { ...s, thumbnailUrl: blobUrl, imageUrl: blobUrl, url: blobUrl } : s;
          })
        );
        setScenes(resolvedWithLocalThumbs);
        if (resolvedWithLocalThumbs.length > 0) {
          setCurrentScene(resolvedWithLocalThumbs[0].id);
        }

        const changedOnDisk =
          opts?.previousPanoModified &&
          scan.panoXmlModified &&
          scan.panoXmlModified !== opts.previousPanoModified;

        toast.success(
          changedOnDisk
            ? `Resumed "${scan.folderName}" — detected updated pano.xml on disk and smart-merged ${scan.panoNodes.length} room(s).`
            : `Loaded ${scan.panoNodes.length} room${scan.panoNodes.length === 1 ? '' : 's'} from local folder`
        );
      } else if (scan.equirectangularFiles.length > 0) {
        const created = await Promise.all(
          scan.equirectangularFiles.slice(0, 64).map(async (rel, idx) => {
            const url = await pool.resolveUrl(rel);
            const rawName = rel.split('/').pop()?.replace(/\.[^.]+$/, '') || `Room ${idx + 1}`;
            const name = sanitizeRoomDisplayName(rawName, `Room ${idx + 1}`);
            return {
              id: `local-${idx}-${Date.now().toString(36)}`,
              name,
              imageUrl: url,
              url,
              thumbnailUrl: url,
              sourceKind: 'local_directory' as const,
              hotspots: [],
            };
          })
        );
        const validCreated = created.filter((r) => Boolean(r.imageUrl));
        const nextScenes = [...baseScenes, ...validCreated];
        setScenes(nextScenes);
        if (validCreated.length > 0) {
          setCurrentScene(validCreated[0].id);
        }
        toast.success(
          `Loaded ${validCreated.length} room${validCreated.length === 1 ? '' : 's'} from local folder`
        );
      } else {
        if (baseScenes.length > 0 && opts?.restoredDraft) {
          setScenes(baseScenes);
        }
        toast.info(`Connected "${scan.folderName}" — no pano.xml or panoramas found.`);
      }

      setActiveLocalFolder(scan.folderName);
    },
    [setCurrentScene, setScenes, updateTourSettings]
  );

  const applyLocalDirectoryHandle = useCallback(
    async (
      handle: FileSystemDirectoryHandle,
      opts?: {
        restoredDraft?: StoredLocalWorkspace['draftSnapshot'];
        previousPanoModified?: number | null;
      }
    ) => {
      const ok = await verifyDirectoryPermission(handle, true);
      if (!ok) {
        toast.error('Folder read/write permission was denied.');
        return;
      }
      activeHandleRef.current = handle;
      const scan = await scanLocalPano2VrDirectory(handle);
      const key = selectedProject?.id || selectedProjectId || 'default';
      await saveLocalDirectoryHandle(key, handle, {
        lastPanoXmlModified: scan.panoXmlModified,
      });
      await applyScannedLocalWorkspace(scan, opts);
      setSavedWorkspace({
        key,
        folderName: scan.folderName,
        handle,
        updatedAt: new Date().toISOString(),
        lastPanoXmlModified: scan.panoXmlModified,
        draftSnapshot: opts?.restoredDraft,
      });
    },
    [applyScannedLocalWorkspace, selectedProject?.id, selectedProjectId]
  );

  const triggerFallbackFolderInput = () => {
    const input = fallbackFolderInputRef.current;
    if (!input) return;
    input.value = '';
    input.click();
  };

  const handleConnectLocalFolder = async () => {
    let isEmbeddedFrame = false;
    try {
      isEmbeddedFrame = window.self !== window.top;
    } catch {
      isEmbeddedFrame = true;
    }

    const hasPicker = 'showDirectoryPicker' in window;
    const picker = (
      window as unknown as {
        showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
      }
    ).showDirectoryPicker;

    // Cross-origin preview iframes (e.g. AI Studio) block showDirectoryPicker with SecurityError —
    // trigger the hidden <input webkitdirectory> immediately inside the user click gesture.
    if (isEmbeddedFrame || !hasPicker || typeof picker !== 'function') {
      triggerFallbackFolderInput();
      return;
    }

    setConnectingLocal(true);
    try {
      const handle = await picker({ mode: 'readwrite' });
      await applyLocalDirectoryHandle(handle);
    } catch (err) {
      const errObj = err as Error | undefined;
      const name = errObj?.name || '';
      const msg = (errObj?.message || '').toLowerCase();
      if (name === 'AbortError') {
        return;
      }
      if (
        name === 'SecurityError' ||
        name === 'NotAllowedError' ||
        msg.includes('cross origin') ||
        msg.includes('sub frame') ||
        msg.includes('file picker')
      ) {
        // Suppress SecurityError toast and seamlessly open <input webkitdirectory> fallback
        triggerFallbackFolderInput();
        return;
      }
      toast.error(errObj?.message || 'Failed to connect local folder.');
    } finally {
      setConnectingLocal(false);
    }
  };

  const handleFallbackFolderSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setConnectingLocal(true);
    try {
      const scan = await scanLocalFileList(files);
      await applyScannedLocalWorkspace(scan);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to scan local folder.');
    } finally {
      setConnectingLocal(false);
      if (fallbackFolderInputRef.current) fallbackFolderInputRef.current.value = '';
    }
  };

  const handleResumeLocalFolder = async () => {
    const key = selectedProject?.id || selectedProjectId || 'default';
    setConnectingLocal(true);
    try {
      const rec = await getLocalDirectoryHandle(key);
      if (!rec?.handle) {
        toast.error('Saved directory handle no longer available.');
        setSavedWorkspace(null);
        return;
      }
      await applyLocalDirectoryHandle(rec.handle, {
        restoredDraft: rec.draftSnapshot,
        previousPanoModified: rec.lastPanoXmlModified,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to resume local folder.');
    } finally {
      setConnectingLocal(false);
    }
  };

  const handleRescanLocalFolder = async () => {
    if (!activeHandleRef.current) {
      toast.info('Re-select the folder to re-scan files in fallback mode.');
      return;
    }
    setConnectingLocal(true);
    try {
      await applyLocalDirectoryHandle(activeHandleRef.current, {
        previousPanoModified: activeScan?.panoXmlModified,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to re-scan local folder.');
    } finally {
      setConnectingLocal(false);
    }
  };

  const handleDisconnectLocalFolder = async (forgetSaved = false) => {
    objectPoolRef.current?.revokeAll();
    activeHandleRef.current = null;
    activeFileMapRef.current = null;
    setActiveLocalFolder(null);
    setActiveScan(null);
    if (typeof window !== 'undefined') {
      delete (window as unknown as { __viztrLocalTileResolver?: unknown }).__viztrLocalTileResolver;
    }
    if (forgetSaved) {
      const key = selectedProject?.id || selectedProjectId || 'default';
      await clearLocalDirectoryHandle(key);
      setSavedWorkspace(null);
      toast.info('Cleared saved local directory workspace.');
    } else {
      toast.info('Disconnected local directory (saved handle kept for quick resume).');
    }
  };

  const handleConfirmPromote = async () => {
    if (!selectedProject) return;
    setPromoting(true);
    setPromotionProgress(null);
    try {
      const currentScenes = useTourStore.getState().scenes;
      const currentSettings = useTourStore.getState().tourSettings;
      const enabledServices: SpatialBundleServiceKey[] =
        selectedProject.activeBundle?.enabledServices?.length
          ? selectedProject.activeBundle.enabledServices
          : ['virtual_tour', 'virtual_reality', 'webxr', 'webar', 'vizsplat'];

      let promotedProject = selectedProject;
      let promotedVersion: number | null = null;

      if (activeFileMapRef.current && activeFileMapRef.current.size > 0) {
        const activeNodeIds = currentScenes
          .map((s) => s.panoNodeId)
          .filter((id): id is string => Boolean(id));

        const promo = await promoteLocalWorkspaceToRelease({
          project: selectedProject,
          bundleName:
            selectedProject.activeBundle?.bundleName ||
            activeLocalFolder ||
            `${selectedProject.title} — Local Release`,
          fileMap: activeFileMapRef.current,
          activeNodeIds: activeNodeIds.length > 0 ? activeNodeIds : undefined,
          enabledServices,
          skipUiBloat: skipUiBloatOnPromote,
          includeIndexHtml: includeIndexHtmlOnPromote,
          onProgress: (p) => setPromotionProgress(p),
        });
        promotedProject = promo.project;
        promotedVersion = promo.version;
        setProjects((prev) =>
          prev.map((p) => (p.id === promotedProject.id ? promotedProject : p))
        );
      }

      // Sync merged Tour Builder scenes & settings onto the newly activated release
      const cloudBaseUrl = (promotedProject.activeBundle?.bundleReleaseUrl || '').replace(
        /\/[^/]*$/,
        ''
      );
      const cleanScenesForCloud = currentScenes.map((s) => ({
        ...s,
        sourceKind: 'cloud_release' as const,
        url: s.url?.startsWith('blob:') ? '' : s.url,
        imageUrl: s.imageUrl?.startsWith('blob:') ? '' : s.imageUrl,
        thumbnailUrl: s.thumbnailUrl?.startsWith('blob:') ? '' : s.thumbnailUrl,
        tileSource: s.tileSource
          ? { ...s.tileSource, baseUrl: cloudBaseUrl || s.tileSource.baseUrl }
          : undefined,
      }));

      const syncRes = await fetch(
        `/api/spatial/projects/${encodeURIComponent(promotedProject.id)}/tour-sync`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-VizTR-Operator': 'superadmin',
          },
          body: JSON.stringify({
            enabledServices,
            tourState: {
              scenes: cleanScenesForCloud,
              tourSettings: currentSettings,
              updatedAt: new Date().toISOString(),
              source: 'local_directory_promoted',
            },
          }),
        }
      );

      if (!syncRes.ok) {
        throw new Error('Uploaded files succeeded, but syncing Tour Builder metadata failed.');
      }

      toast.success(
        promotedVersion
          ? `Promoted "${activeLocalFolder}" to ${promotedProject.title} v${promotedVersion} — all ${enabledServices.length} spatial launch links are live!`
          : `Synced Tour Builder state to ${promotedProject.title}.`
      );
      setPromoteModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to promote local workspace.');
    } finally {
      setPromoting(false);
    }
  };

  const handleAutoLinkRooms = () => {
    if (scenes.length < 2) {
      toast.info('Add at least 2 rooms to auto-link.');
      return;
    }
    const result = autoLinkRooms(scenes);
    setScenes(result.scenes);
    toast.success(
      `Auto-linked ${result.linksCreated} floor ring(s) (${result.mode === 'spatial_bearing' ? 'Spatial Bearing' : 'Sequential Chain'}).`
    );
  };

  const handleAutoGenerateGuidedTour = () => {
    if (scenes.length === 0) {
      toast.info('Add rooms first to generate a guided tour.');
      return;
    }
    const curated = scenes.filter(isCuratedHighlightRoom);
    const source = curated.length > 0 ? curated : scenes;
    const steps = source.map((s) => ({
      sceneId: s.id,
      title: sanitizeRoomDisplayName(s.name, s.id),
      dwellMs: 4500,
    }));
    updateTourSettings({
      guidedTour: steps,
      autoRotate: true,
    });
    toast.success(`Generated Guided Tour across ${steps.length} highlight room(s).`);
  };

  return (
    <>
      <input
        ref={setFallbackInputRef}
        type="file"
        multiple
        accept="image/*,.xml,.json,.sog,.glb,.usdz"
        onChange={(e) => void handleFallbackFolderSelected(e)}
        className="hidden"
      />

      <div className="h-9 bg-[#18181b] border-b border-[#353436] px-3 flex items-center justify-between gap-2 text-[11px] font-mono overflow-x-auto flex-shrink-0">
        {/* Left: Spatial Project Selector + Sync + Local Folder */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 text-[#A1A1AA]">
            <Cloud className="w-3.5 h-3.5 text-[#63D7E8]" />
            <span>Spatial Project:</span>
          </div>
          <select
            value={selectedProject?.id || ''}
            onChange={(e) => void handleSelectProject(e.target.value)}
            className="bg-[#131314] border border-[#353436] rounded-md px-2 py-0.5 text-[11px] text-[#dbfcff] focus:outline-none focus:border-[#63D7E8]"
          >
            {projects.length === 0 ? (
              <option value="">No Spatial Projects</option>
            ) : (
              projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.slug})
                </option>
              ))
            )}
          </select>

          {selectedProject?.activeBundle && (
            <span className="px-1.5 py-0.5 rounded-md bg-[#131314] border border-[#353436] text-[10px] text-[#A1A1AA] tabular-nums">
              v{selectedProject.activeBundle.version}
            </span>
          )}

          <button
            type="button"
            onClick={handleSyncFromRelease}
            disabled={syncing || !selectedProject}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-[#dbfcff] disabled:opacity-40 cursor-pointer"
          >
            {syncing ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3 text-[#63D7E8]" />}
            Sync Release
          </button>

          <button
            type="button"
            onClick={handleConnectLocalFolder}
            disabled={connectingLocal}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#201f20] border border-[#63D7E8]/40 hover:border-[#63D7E8] text-[#dbfcff] cursor-pointer"
          >
            {connectingLocal ? (
              <Loader2 className="w-3 h-3 animate-spin text-[#63D7E8]" />
            ) : (
              <FolderOpen className="w-3 h-3 text-[#63D7E8]" />
            )}
            {activeLocalFolder ? `Local: ${activeLocalFolder}` : 'Connect Local Folder'}
          </button>

          {activeLocalFolder && (
            <>
              <button
                type="button"
                onClick={() => void handleRescanLocalFolder()}
                disabled={connectingLocal}
                title="Re-scan local folder for updated pano.xml or tiles"
                className="p-1 rounded-md bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-[#A1A1AA] hover:text-[#dbfcff] cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => void handleDisconnectLocalFolder(false)}
                title="Disconnect local folder"
                className="p-1 rounded-md bg-[#201f20] border border-[#353436] hover:border-red-400/60 text-[#A1A1AA] hover:text-red-300 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleAutoLinkRooms}
            disabled={scenes.length < 2}
            title="Auto-link rooms with bidirectional floor rings"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-[#dbfcff] disabled:opacity-40 cursor-pointer"
          >
            <Link2 className="w-3 h-3 text-[#63D7E8]" />
            Auto-Link Rooms
          </button>

          <button
            type="button"
            onClick={handleAutoGenerateGuidedTour}
            disabled={scenes.length === 0}
            title="Auto-generate Guided Tour from highlight rooms"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-[#dbfcff] disabled:opacity-40 cursor-pointer"
          >
            <Play className="w-3 h-3 text-[#63D7E8]" />
            Auto-Tour
          </button>

          <button
            type="button"
            onClick={() => setTuningOpen((v) => !v)}
            title="Configure 3D Reticle, Magnetic Snap & Dolly Physics"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border cursor-pointer ${
              tuningOpen
                ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
                : 'bg-[#201f20] border-[#353436] hover:border-[#63D7E8] text-[#dbfcff]'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            Reticle &amp; Dolly
          </button>

          {hasLocalScenes && selectedProject && (
            <button
              type="button"
              onClick={openPromoteModal}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/50 text-amber-200 hover:bg-amber-500/25 cursor-pointer"
            >
              <UploadCloud className="w-3 h-3" />
              Promote Local
            </button>
          )}
        </div>

        {/* Right: 5-Service Live Status Strip */}
        {selectedProject && (
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] text-[#71717A] mr-1">5-Service Live:</span>
            {SPATIAL_BUNDLE_SERVICE_ORDER.map((svcKey) => {
              const enabled = selectedProject.activeBundle?.enabledServices?.includes(svcKey);
              const def = SPATIAL_BUNDLE_SERVICES[svcKey];
              return (
                <a
                  key={svcKey}
                  href={`/api/spatial/launch/${encodeURIComponent(selectedProject.slug)}?service=${encodeURIComponent(svcKey)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border text-[10px] ${
                    enabled
                      ? 'bg-[#63D7E8]/10 border-[#63D7E8]/50 text-[#dbfcff] hover:border-[#63D7E8]'
                      : 'bg-[#131314] border-[#353436] text-[#71717A]'
                  }`}
                >
                  {def.shortLabel}
                  {enabled && <ArrowUpRight className="w-2.5 h-2.5" />}
                </a>
              );
            })}
          </div>
        )}
      </div>

      {/* Cross-Session IndexedDB Resume Banner */}
      {!activeLocalFolder && savedWorkspace?.folderName && (
        <div className="bg-[#201f20] border-b border-amber-500/30 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono flex-shrink-0">
          <div className="flex items-center gap-2 text-amber-200 min-w-0">
            <HardDrive className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">
              Saved Local Workspace Detected:{' '}
              <strong className="text-white">{savedWorkspace.folderName}</strong>
              {savedWorkspace.updatedAt ? ` · Last synced ${formatUtcShort(savedWorkspace.updatedAt)}` : ''}
              {savedWorkspace.draftSnapshot?.scenes?.length
                ? ` · ${savedWorkspace.draftSnapshot.scenes.length} draft room(s)`
                : ''}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleResumeLocalFolder()}
              disabled={connectingLocal}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#63D7E8] hover:bg-[#dbfcff] text-[#131314] font-bold text-[11px] cursor-pointer disabled:opacity-50"
            >
              {connectingLocal ? <Loader2 className="w-3 h-3 animate-spin" /> : <FolderOpen className="w-3 h-3" />}
              Resume Local Directory ({savedWorkspace.folderName})
            </button>
            <button
              type="button"
              onClick={() => void handleDisconnectLocalFolder(true)}
              className="px-2 py-1 rounded-md bg-[#131314] border border-[#353436] hover:border-red-400/50 text-[#A1A1AA] hover:text-red-300 text-[10px] cursor-pointer"
            >
              Dismiss / Forget
            </button>
          </div>
        </div>
      )}

      {/* Live Reticle & Dolly Tuning Popover in Tour Builder */}
      {tuningOpen && (
        <NavigationTuningPopover
          config={{
            ...DEFAULT_SPATIAL_NAVIGATION_CONFIG,
            ...(tourSettings.navigationConfig || {}),
          }}
          onChange={(next) => updateTourSettings({ navigationConfig: next })}
          onClose={() => setTuningOpen(false)}
          onCopied={() => toast.success('Navigation config JSON copied')}
          positionClassName="fixed top-24 left-1/2 -translate-x-1/2 z-50"
        />
      )}

      {/* One-Click Local-to-Release Promotion Modal */}
      {promoteModalOpen && selectedProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-lg border border-[#353436] bg-[#131314] p-5 space-y-4 text-white">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-display font-bold text-white">
                  Promote Local Directory to Spatial Release
                </h3>
                <p className="text-[11px] font-mono text-[#A1A1AA] mt-0.5">
                  Target: <span className="text-[#dbfcff]">{selectedProject.title}</span> ({selectedProject.slug})
                </p>
              </div>
              <button
                type="button"
                disabled={promoting}
                onClick={() => setPromoteModalOpen(false)}
                className="p-1 rounded-md bg-[#201f20] border border-[#353436] text-[#A1A1AA] hover:text-white cursor-pointer disabled:opacity-40"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
              <div className="p-2.5 rounded-md bg-[#201f20] border border-[#353436]">
                <div className="text-[10px] text-[#71717A]">Active Rooms</div>
                <div className="text-white font-bold tabular-nums mt-0.5">{scenes.length}</div>
              </div>
              <div className="p-2.5 rounded-md bg-[#201f20] border border-[#353436]">
                <div className="text-[10px] text-[#71717A]">Local Files</div>
                <div className="text-white font-bold tabular-nums mt-0.5">
                  {activeFileMapRef.current?.size ?? 0}
                </div>
              </div>
              <div className="p-2.5 rounded-md bg-[#201f20] border border-[#353436]">
                <div className="text-[10px] text-[#71717A]">3D / Splat Assets</div>
                <div className="text-[#63D7E8] font-bold tabular-nums mt-0.5">
                  {(activeScan?.detectedAssets.splatFiles.length ?? 0) +
                    (activeScan?.detectedAssets.glbFiles.length ?? 0) +
                    (activeScan?.detectedAssets.usdzFiles.length ?? 0)}
                </div>
              </div>
            </div>

            <div className="space-y-2 p-3 rounded-md bg-[#201f20] border border-[#353436] text-[11px] font-mono">
              <label className="flex items-center gap-2 text-[#dbfcff] cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipUiBloatOnPromote}
                  disabled={promoting}
                  onChange={(e) => setSkipUiBloatOnPromote(e.target.checked)}
                  className="accent-[#63D7E8]"
                />
                <span>Skip redundant Pano2VR UI bloat (skin.js, vrskin.js, images/, three.min.js)</span>
              </label>
              <label className="flex items-center gap-2 text-[#A1A1AA] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeIndexHtmlOnPromote}
                  disabled={promoting}
                  onChange={(e) => setIncludeIndexHtmlOnPromote(e.target.checked)}
                  className="accent-[#63D7E8]"
                />
                <span>Include index.html (preserves optional Raw Pano2VR HTML toggle)</span>
              </label>
            </div>

            {promotionProgress && (
              <div className="space-y-1.5 text-[11px] font-mono">
                <div className="flex items-center justify-between text-[#dbfcff] tabular-nums">
                  <span className="truncate">{promotionProgress.message}</span>
                  <span>{promotionProgress.percent}%</span>
                </div>
                <div className="h-2 rounded-md bg-[#201f20] border border-[#353436] overflow-hidden">
                  <div
                    className="h-full bg-[#63D7E8] transition-all"
                    style={{ width: `${promotionProgress.percent}%` }}
                  />
                </div>
                {promotionProgress.totalBytes > 0 && (
                  <div className="text-[10px] text-[#71717A] tabular-nums">
                    {formatMb(promotionProgress.uploadedBytes)} / {formatMb(promotionProgress.totalBytes)}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={promoting}
                onClick={() => setPromoteModalOpen(false)}
                className="px-3 py-1.5 rounded-md bg-[#201f20] border border-[#353436] text-xs font-mono text-[#A1A1AA] cursor-pointer disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={promoting}
                onClick={() => void handleConfirmPromote()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#63D7E8] hover:bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold cursor-pointer disabled:opacity-50"
              >
                {promoting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="w-3.5 h-3.5" />
                )}
                {promoting ? 'Promoting Release...' : 'Upload & Publish Live Release'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
