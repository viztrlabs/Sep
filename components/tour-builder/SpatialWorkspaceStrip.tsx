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
} from 'lucide-react';
import { tourToast as toast } from '@/lib/tourToast';
import { useTourStore } from '@/lib/tourClientStore';
import { DEFAULT_SPATIAL_NAVIGATION_CONFIG } from '@/lib/xr/three-panorama-engine';
import { NavigationTuningPopover } from '@/components/spatial/NavigationTuningPopover';
import { autoLinkRooms, isCuratedHighlightRoom, sanitizeRoomDisplayName } from '@/lib/tour-builder/auto-link';
import {
  createLocalObjectUrlPool,
  getLocalDirectoryHandle,
  saveLocalDirectoryHandle,
  scanLocalPano2VrDirectory,
  verifyDirectoryPermission,
} from '@/lib/xr/local-workspace-idb';
import { smartMergePanoNodesIntoScenes } from '@/lib/xr/pano-smart-merge';
import {
  SPATIAL_BUNDLE_SERVICES,
  SPATIAL_BUNDLE_SERVICE_ORDER,
  type Pano2VrParsedNode,
  type SpatialProjectRecord,
} from '@/lib/spatial/types';

interface SpatialWorkspaceStripProps {
  initialProjectId?: string;
}

export function SpatialWorkspaceStrip({ initialProjectId }: SpatialWorkspaceStripProps) {
  const scenes = useTourStore((s) => s.scenes);
  const tourSettings = useTourStore((s) => s.tourSettings);
  const setScenes = useTourStore((s) => s.setScenes);
  const updateTourSettings = useTourStore((s) => s.updateTourSettings);
  const [tuningOpen, setTuningOpen] = useState(false);

  const [projects, setProjects] = useState<SpatialProjectRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(initialProjectId || '');
  const [syncing, setSyncing] = useState(false);
  const [connectingLocal, setConnectingLocal] = useState(false);
  const [savedFolderName, setSavedFolderName] = useState<string | null>(null);
  const [activeLocalFolder, setActiveLocalFolder] = useState<string | null>(null);
  const [promoteModalOpen, setPromoteModalOpen] = useState(false);

  const objectPoolRef = useRef<ReturnType<typeof createLocalObjectUrlPool> | null>(null);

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

  useEffect(() => {
    const key = selectedProjectId || 'default';
    void getLocalDirectoryHandle(key).then((rec) => {
      if (rec?.folderName) setSavedFolderName(rec.folderName);
      else setSavedFolderName(null);
    });
  }, [selectedProjectId]);

  useEffect(() => {
    return () => {
      objectPoolRef.current?.revokeAll();
      if (typeof window !== 'undefined') {
        delete (window as unknown as { __viztrLocalTileResolver?: unknown }).__viztrLocalTileResolver;
      }
    };
  }, []);

  const selectedProject = useMemo(
    () =>
      projects.find(
        (p) => p.id === selectedProjectId || p.slug === selectedProjectId
      ) || null,
    [projects, selectedProjectId]
  );

  const hasLocalScenes = useMemo(
    () => scenes.some((s) => s.sourceKind === 'local_directory'),
    [scenes]
  );

  const handleSyncFromRelease = useCallback(async () => {
    if (!selectedProject) {
      toast.error('Select a Spatial Project first.');
      return;
    }
    setSyncing(true);
    try {
      const res = await fetch(
        `/api/spatial/projects/${encodeURIComponent(selectedProject.id)}/tour-sync`
      );
      const json = (await res.json()) as {
        success?: boolean;
        error?: string;
        data?: {
          activeBundle?: { bundleReleaseUrl?: string } | null;
          panoNodes?: Pano2VrParsedNode[];
          disabledNodeIds?: string[];
        };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'Failed to sync from Spatial Release.');
      }
      const panoNodes = json.data.panoNodes || [];
      if (panoNodes.length === 0) {
        toast.info('No Pano2VR nodes found in active bundle — keeping current rooms.');
        return;
      }
      const baseUrl = (json.data.activeBundle?.bundleReleaseUrl || '').replace(/\/[^/]*$/, '');
      const merged = smartMergePanoNodesIntoScenes({
        existingScenes: scenes,
        panoNodes,
        disabledNodeIds: json.data.disabledNodeIds || [],
        baseUrl,
        sourceKind: 'cloud_release',
      });
      setScenes(merged);
      toast.success(`Synced ${panoNodes.length} Pano2VR node(s) from ${selectedProject.title}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Spatial sync failed.');
    } finally {
      setSyncing(false);
    }
  }, [scenes, selectedProject, setScenes]);

  const applyLocalDirectoryHandle = useCallback(
    async (handle: FileSystemDirectoryHandle) => {
      const ok = await verifyDirectoryPermission(handle, false);
      if (!ok) {
        toast.error('Folder read permission was denied.');
        return;
      }
      const scan = await scanLocalPano2VrDirectory(handle);
      objectPoolRef.current?.revokeAll();
      const pool = createLocalObjectUrlPool(scan.fileMap);
      objectPoolRef.current = pool;
      if (typeof window !== 'undefined') {
        (
          window as unknown as {
            __viztrLocalTileResolver?: (rel: string) => Promise<string>;
          }
        ).__viztrLocalTileResolver = (rel: string) => pool.resolveUrl(rel);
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
          existingScenes: scenes,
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
            if (s.sourceKind !== 'local_directory' || !s.thumbnailUrl || s.thumbnailUrl.startsWith('blob:') || s.thumbnailUrl.startsWith('/')) {
              return s;
            }
            const blobUrl = await pool.resolveUrl(s.thumbnailUrl);
            return blobUrl ? { ...s, thumbnailUrl: blobUrl, imageUrl: blobUrl, url: blobUrl } : s;
          })
        );
        setScenes(resolvedWithLocalThumbs);
        toast.success(
          `Connected "${scan.folderName}" (${scan.panoNodes.length} Pano2VR nodes, ${scan.detectedAssets.splatFiles.length} splat, ${scan.detectedAssets.glbFiles.length} GLB).`
        );
      } else if (scan.equirectangularFiles.length > 0) {
        const created = await Promise.all(
          scan.equirectangularFiles.slice(0, 24).map(async (rel, idx) => {
            const url = await pool.resolveUrl(rel);
            const name = rel.split('/').pop()?.replace(/\.[^.]+$/, '') || `Room ${idx + 1}`;
            return {
              id: `local-${idx}-${Date.now().toString(36)}`,
              name,
              imageUrl: url,
              url,
              sourceKind: 'local_directory' as const,
              hotspots: [],
            };
          })
        );
        setScenes([...scenes, ...created]);
        toast.success(`Loaded ${created.length} panorama(s) from "${scan.folderName}".`);
      } else {
        toast.info(`Connected "${scan.folderName}" — no pano.xml or panoramas found.`);
      }

      setActiveLocalFolder(scan.folderName);
      setSavedFolderName(scan.folderName);
    },
    [scenes, setScenes]
  );

  const handleConnectLocalFolder = async () => {
    const picker = (
      window as unknown as {
        showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
      }
    ).showDirectoryPicker;
    if (typeof picker !== 'function') {
      toast.error('Your browser does not support File System Access API (use Chrome or Edge).');
      return;
    }
    setConnectingLocal(true);
    try {
      const handle = await picker();
      const key = selectedProjectId || 'default';
      await saveLocalDirectoryHandle(key, handle);
      await applyLocalDirectoryHandle(handle);
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        toast.error(err instanceof Error ? err.message : 'Failed to connect local folder.');
      }
    } finally {
      setConnectingLocal(false);
    }
  };

  const handleResumeLocalFolder = async () => {
    const key = selectedProjectId || 'default';
    setConnectingLocal(true);
    try {
      const rec = await getLocalDirectoryHandle(key);
      if (!rec?.handle) {
        toast.error('Saved directory handle no longer available.');
        setSavedFolderName(null);
        return;
      }
      await applyLocalDirectoryHandle(rec.handle);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to resume local folder.');
    } finally {
      setConnectingLocal(false);
    }
  };

  const handleConfirmPromote = async () => {
    if (!selectedProject) return;
    try {
      await fetch(
        `/api/spatial/projects/${encodeURIComponent(selectedProject.id)}/tour-sync`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tourState: {
              scenes,
              updatedAt: new Date().toISOString(),
              source: 'local_directory_promoted',
            },
          }),
        }
      );
      toast.success(`Synced tour metadata to ${selectedProject.title}. Open Spatial Pipeline to upload new local files.`);
      setPromoteModalOpen(false);
    } catch {
      toast.error('Failed to sync local tour metadata.');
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
      <div className="h-9 bg-[#18181b] border-b border-[#353436] px-3 flex items-center justify-between gap-2 text-[11px] font-mono overflow-x-auto flex-shrink-0">
        {/* Left: Spatial Project Selector + Sync + Local Folder */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 text-[#A1A1AA]">
            <Cloud className="w-3.5 h-3.5 text-[#63D7E8]" />
            <span>Spatial Project:</span>
          </div>
          <select
            value={selectedProject?.id || ''}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="bg-[#131314] border border-[#353436] rounded px-2 py-0.5 text-[11px] text-[#dbfcff] focus:outline-none focus:border-[#63D7E8]"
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

          <button
            type="button"
            onClick={handleSyncFromRelease}
            disabled={syncing || !selectedProject}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-[#dbfcff] disabled:opacity-40 cursor-pointer"
          >
            {syncing ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3 text-[#63D7E8]" />}
            Sync Release
          </button>

          <button
            type="button"
            onClick={handleConnectLocalFolder}
            disabled={connectingLocal}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-[#dbfcff] cursor-pointer"
          >
            <FolderOpen className="w-3 h-3 text-[#63D7E8]" />
            {activeLocalFolder ? `Local: ${activeLocalFolder}` : 'Connect Local Folder'}
          </button>

          {!activeLocalFolder && savedFolderName && (
            <button
              type="button"
              onClick={handleResumeLocalFolder}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#63D7E8]/15 border border-[#63D7E8]/50 text-[#63D7E8] hover:bg-[#63D7E8]/25 cursor-pointer"
            >
              <HardDrive className="w-3 h-3" />
              Resume &ldquo;{savedFolderName}&rdquo;
            </button>
          )}

          <button
            type="button"
            onClick={handleAutoLinkRooms}
            disabled={scenes.length < 2}
            title="Auto-link rooms with bidirectional floor rings"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-[#dbfcff] disabled:opacity-40 cursor-pointer"
          >
            <Link2 className="w-3 h-3 text-[#63D7E8]" />
            Auto-Link Rooms
          </button>

          <button
            type="button"
            onClick={handleAutoGenerateGuidedTour}
            disabled={scenes.length === 0}
            title="Auto-generate Guided Tour from highlight rooms"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-[#dbfcff] disabled:opacity-40 cursor-pointer"
          >
            <Play className="w-3 h-3 text-[#63D7E8]" />
            Auto-Tour
          </button>

          <button
            type="button"
            onClick={() => setTuningOpen((v) => !v)}
            title="Configure 3D Reticle, Magnetic Snap & Dolly Physics"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border cursor-pointer ${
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
              onClick={() => setPromoteModalOpen(true)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/50 text-amber-200 hover:bg-amber-500/25 cursor-pointer"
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
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[10px] ${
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

      {/* Promote Local-to-Release Modal */}
      {promoteModalOpen && selectedProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-xl border border-[#353436] bg-[#131314] p-5 space-y-4 text-white">
            <h3 className="text-sm font-display font-bold">
              Promote Local Workspace to {selectedProject.title}
            </h3>
            <p className="text-xs font-mono text-[#A1A1AA] leading-relaxed">
              Your local folder scenes and hotspots will be synced to{' '}
              <span className="text-[#dbfcff]">{selectedProject.slug}</span>. To upload new local tile/model binaries to cloud storage, use the Spatial Pipeline bundle uploader after syncing.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPromoteModalOpen(false)}
                className="px-3 py-1.5 rounded bg-[#201f20] border border-[#353436] text-xs font-mono text-[#A1A1AA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPromote}
                className="px-3.5 py-1.5 rounded bg-[#63D7E8] text-[#131314] text-xs font-mono font-bold cursor-pointer"
              >
                Sync Tour Metadata
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
