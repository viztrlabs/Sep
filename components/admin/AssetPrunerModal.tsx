'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCode2,
  HardDrive,
  Layers,
  Loader2,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AssetGroupCategory,
  ManifestFileEntry,
  Pano2VrParsedNode,
  SpatialBundleMetadata,
  ViewerMode,
} from '@/lib/spatial/types';

interface AssetPrunerModalProps {
  open: boolean;
  projectId: string;
  version?: number;
  onClose: () => void;
  onUpdated?: () => void;
  onNotify?: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const CATEGORY_LABELS: Record<AssetGroupCategory, string> = {
  panorama_tiles: 'Panorama Tiles',
  pano_manifest: 'Pano2VR XML Manifest',
  splat_models: 'Gaussian Splats (.spz/.ply)',
  glb_models: 'GLB / glTF Meshes',
  usdz_models: 'USDZ AR Models',
  webxr_html_bloat: 'Legacy Pano2VR HTML / Skin',
  other: 'Other Assets',
};

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function AssetPrunerModal({
  open,
  projectId,
  version,
  onClose,
  onUpdated,
  onNotify,
}: AssetPrunerModalProps) {
  const [loading, setLoading] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [pruning, setPruning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [bundle, setBundle] = useState<SpatialBundleMetadata | null>(null);
  const [files, setFiles] = useState<ManifestFileEntry[]>([]);
  const [summary, setSummary] = useState<Record<AssetGroupCategory, { count: number; totalBytes: number }> | null>(null);
  const [panoNodes, setPanoNodes] = useState<Pano2VrParsedNode[]>([]);
  const [viewerMode, setViewerMode] = useState<ViewerMode>('headless');
  const [allowRawHtmlToggle, setAllowRawHtmlToggle] = useState(true);
  const [disabledNodeIds, setDisabledNodeIds] = useState<string[]>([]);
  const [selectedToPrune, setSelectedToPrune] = useState<Record<string, boolean>>({});
  const [confirmingPrune, setConfirmingPrune] = useState(false);
  const [deletingSinglePath, setDeletingSinglePath] = useState<string | null>(null);

  const loadManifest = useCallback(async () => {
    if (!open || !projectId) return;
    setLoading(true);
    setError(null);
    try {
      const qs = typeof version === 'number' ? `?version=${version}` : '';
      const res = await fetch(`/api/spatial/projects/${encodeURIComponent(projectId)}/bundle/manifest${qs}`);
      const json = (await res.json()) as {
        success?: boolean;
        error?: string;
        data?: {
          bundle: SpatialBundleMetadata;
          files: ManifestFileEntry[];
          summary: Record<AssetGroupCategory, { count: number; totalBytes: number }>;
          panoNodes: Pano2VrParsedNode[];
          viewerMode: ViewerMode;
          allowRawHtmlToggle: boolean;
          disabledNodeIds: string[];
        };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'Failed to load bundle manifest.');
      }
      setBundle(json.data.bundle);
      setFiles(json.data.files);
      setSummary(json.data.summary);
      setPanoNodes(json.data.panoNodes);
      setViewerMode(json.data.viewerMode);
      setAllowRawHtmlToggle(json.data.allowRawHtmlToggle);
      setDisabledNodeIds(json.data.disabledNodeIds);

      const initialPrune: Record<string, boolean> = {};
      for (const f of json.data.files) {
        if (f.safeToRemove && f.defaultSelected) {
          initialPrune[f.relativePath] = true;
        }
      }
      setSelectedToPrune(initialPrune);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load manifest.');
    } finally {
      setLoading(false);
    }
  }, [open, projectId, version]);

  useEffect(() => {
    void loadManifest();
  }, [loadManifest]);

  const bloatCandidates = useMemo(
    () => files.filter((f) => f.safeToRemove),
    [files]
  );

  const selectedPruneList = useMemo(
    () => bloatCandidates.filter((f) => selectedToPrune[f.relativePath]),
    [bloatCandidates, selectedToPrune]
  );

  const reclaimableBytes = useMemo(
    () => selectedPruneList.reduce((acc, f) => acc + f.sizeBytes, 0),
    [selectedPruneList]
  );

  const handleToggleNode = (nodeId: string) => {
    setDisabledNodeIds((prev) =>
      prev.includes(nodeId) ? prev.filter((id) => id !== nodeId) : [...prev, nodeId]
    );
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      const res = await fetch(`/api/spatial/projects/${encodeURIComponent(projectId)}/bundle/manifest`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: bundle?.version ?? version,
          viewerMode,
          allowRawHtmlToggle,
          disabledNodeIds,
        }),
      });
      const json = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to save viewer & node settings.');
      }
      onNotify?.('Updated Headless Viewer mode and active Pano2VR nodes.', 'success');
      onUpdated?.();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const indexHtmlSelectedForRemoval = useMemo(
    () =>
      selectedPruneList.some((f) => {
        const low = f.relativePath.toLowerCase();
        return low === 'index.html' || low.endsWith('/index.html');
      }),
    [selectedPruneList]
  );

  const executePrunePaths = async (paths: string[], singlePath?: string) => {
    if (paths.length === 0) return;
    if (singlePath) setDeletingSinglePath(singlePath);
    else setPruning(true);
    try {
      const res = await fetch(`/api/spatial/projects/${encodeURIComponent(projectId)}/bundle/manifest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'prune',
          version: bundle?.version ?? version,
          relativePaths: paths,
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        error?: string;
        data?: { deletedCount: number; freedBytes: number };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'Prune operation failed.');
      }
      onNotify?.(
        `Pruned ${json.data.deletedCount} redundant file(s), freeing ${formatBytes(json.data.freedBytes)}.`,
        'success'
      );
      setConfirmingPrune(false);
      await loadManifest();
      onUpdated?.();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Prune operation failed.', 'error');
    } finally {
      if (singlePath) setDeletingSinglePath(null);
      else setPruning(false);
    }
  };

  const handlePruneSelected = async () => {
    await executePrunePaths(selectedPruneList.map((f) => f.relativePath));
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl border border-[#353436] bg-[#131314] text-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#353436] bg-[#201f20] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#131314] border border-[#63D7E8]/50 flex items-center justify-center text-[#63D7E8]">
              <Settings2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-display font-bold text-white">
                Asset Manifest, Headless Mode &amp; Bloat Pruner
              </h2>
              <p className="text-[11px] font-mono text-[#A1A1AA]">
                {bundle ? `${bundle.bundleName} · v${bundle.version} · ${bundle.fileCount} files (${formatBytes(bundle.totalBytes)})` : 'Inspecting bundle manifest...'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md bg-[#131314] border border-[#353436] text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs font-mono text-[#63D7E8]">
              <Loader2 className="w-4 h-4 animate-spin" />
              Scanning bundle manifest &amp; pano.xml...
            </div>
          ) : error ? (
            <div className="p-4 rounded-lg border border-red-500/40 bg-red-950/20 text-xs font-mono text-red-300">
              {error}
            </div>
          ) : (
            <>
              {/* 1. Asset Group Breakdown */}
              {summary && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA]">
                    <HardDrive className="w-3.5 h-3.5 text-[#63D7E8]" />
                    Bundle Asset Breakdown
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(Object.keys(summary) as AssetGroupCategory[])
                      .filter((cat) => summary[cat].count > 0)
                      .map((cat) => (
                        <div
                          key={cat}
                          className="p-3 rounded-lg border border-[#353436] bg-[#201f20] space-y-1"
                        >
                          <div className="text-[10px] font-mono text-[#A1A1AA] truncate">
                            {CATEGORY_LABELS[cat]}
                          </div>
                          <div className="text-xs font-mono font-bold text-white tabular-nums">
                            {summary[cat].count} files · {formatBytes(summary[cat].totalBytes)}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* 2. Headless Viewer Mode & Raw HTML Fallback Switch */}
              <div className="p-4 rounded-lg border border-[#353436] bg-[#201f20] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-display font-bold text-white">
                      Runtime Viewer Mode
                    </div>
                    <p className="text-[11px] font-mono text-[#A1A1AA]">
                      Headless mode streams cube tiles directly into VizTR Three.js without loading Pano2VR skin.js.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setViewerMode('headless')}
                      className={`px-3 py-1.5 rounded-md text-xs font-mono border cursor-pointer ${
                        viewerMode === 'headless'
                          ? 'bg-[#63D7E8]/15 border-[#63D7E8] text-[#dbfcff]'
                          : 'bg-[#131314] border-[#353436] text-[#A1A1AA]'
                      }`}
                    >
                      Headless Three.js (Default)
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewerMode('raw_html')}
                      className={`px-3 py-1.5 rounded-md text-xs font-mono border cursor-pointer ${
                        viewerMode === 'raw_html'
                          ? 'bg-[#63D7E8]/15 border-[#63D7E8] text-[#dbfcff]'
                          : 'bg-[#131314] border-[#353436] text-[#A1A1AA]'
                      }`}
                    >
                      Raw Pano2VR HTML
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-[11px] font-mono text-[#dbfcff] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowRawHtmlToggle}
                    onChange={(e) => setAllowRawHtmlToggle(e.target.checked)}
                    className="accent-[#63D7E8]"
                  />
                  Allow ?viewer=raw_html fallback switch in public player
                </label>
              </div>

              {/* 3. Pano2VR Node Visibility Matrix */}
              {panoNodes.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA]">
                      <Layers className="w-3.5 h-3.5 text-[#63D7E8]" />
                      Pano2VR Nodes ({panoNodes.length - disabledNodeIds.length} / {panoNodes.length} Active)
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                    {panoNodes.map((node) => {
                      const isDisabled = disabledNodeIds.includes(node.nodeId);
                      return (
                        <button
                          key={node.nodeId}
                          type="button"
                          onClick={() => handleToggleNode(node.nodeId)}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md border text-left text-xs font-mono cursor-pointer ${
                            isDisabled
                              ? 'bg-[#131314] border-[#353436] text-[#71717A] opacity-70'
                              : 'bg-[#201f20] border-[#63D7E8]/40 text-[#dbfcff]'
                          }`}
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-bold">{node.title}</span>{' '}
                            <span className="text-[10px] text-[#71717A]">({node.nodeId})</span>
                          </div>
                          {isDisabled ? (
                            <EyeOff className="w-3.5 h-3.5 shrink-0 text-[#71717A]" />
                          ) : (
                            <Eye className="w-3.5 h-3.5 shrink-0 text-[#63D7E8]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 4. Redundant Bloat Pruner */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA]">
                    <FileCode2 className="w-3.5 h-3.5 text-[#63D7E8]" />
                    Redundant Pano2VR Boilerplate ({bloatCandidates.length} detected)
                  </div>
                  <span className="text-[11px] font-mono text-[#63D7E8] tabular-nums">
                    Selected to prune: {selectedPruneList.length} ({formatBytes(reclaimableBytes)})
                  </span>
                </div>

                {indexHtmlSelectedForRemoval && (allowRawHtmlToggle || viewerMode === 'raw_html') && (
                  <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-950/25 text-[11px] font-mono text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      <strong>index.html</strong> is selected for removal while Raw Pano2VR HTML fallback is enabled. Untick <code>index.html</code> to preserve the optional raw HTML viewer switch.
                    </span>
                  </div>
                )}

                {bloatCandidates.length === 0 ? (
                  <div className="p-3 rounded-lg border border-[#353436] bg-[#201f20] text-xs font-mono text-[#A1A1AA] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#63D7E8]" />
                    Bundle is clean — no redundant Pano2VR skin/JS boilerplate detected.
                  </div>
                ) : (
                  <div className="max-h-48 overflow-y-auto rounded-lg border border-[#353436] bg-[#201f20] divide-y divide-[#353436]">
                    {bloatCandidates.map((entry) => {
                      const checked = Boolean(selectedToPrune[entry.relativePath]);
                      const isDeletingThis = deletingSinglePath === entry.relativePath;
                      return (
                        <div
                          key={entry.relativePath}
                          className="flex items-center justify-between gap-3 px-3 py-2 text-xs font-mono hover:bg-[#131314]/50"
                        >
                          <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setConfirmingPrune(false);
                                setSelectedToPrune((prev) => ({
                                  ...prev,
                                  [entry.relativePath]: e.target.checked,
                                }));
                              }}
                              className="accent-[#63D7E8]"
                            />
                            <div className="min-w-0">
                              <div className="text-[#dbfcff] truncate">{entry.relativePath}</div>
                              {entry.reason && (
                                <div className="text-[10px] text-[#71717A] truncate">
                                  {entry.reason}
                                </div>
                              )}
                            </div>
                          </label>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[11px] text-[#A1A1AA] tabular-nums">
                              {formatBytes(entry.sizeBytes)}
                            </span>
                            <button
                              type="button"
                              disabled={pruning || Boolean(deletingSinglePath)}
                              onClick={() => void executePrunePaths([entry.relativePath], entry.relativePath)}
                              title={`Permanently delete ${entry.relativePath}`}
                              className="p-1 rounded-md bg-[#131314] border border-[#353436] hover:border-red-400/60 text-[#A1A1AA] hover:text-red-300 disabled:opacity-40 cursor-pointer"
                            >
                              {isDeletingThis ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Trash2 className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#353436] bg-[#201f20] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {confirmingPrune ? (
              <>
                <button
                  type="button"
                  onClick={handlePruneSelected}
                  disabled={pruning || selectedPruneList.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-red-600 hover:bg-red-500 text-xs font-mono font-bold text-white disabled:opacity-40 cursor-pointer"
                >
                  {pruning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  Confirm Delete ({selectedPruneList.length} · {formatBytes(reclaimableBytes)})
                </button>
                <button
                  type="button"
                  disabled={pruning}
                  onClick={() => setConfirmingPrune(false)}
                  className="px-2.5 py-2 rounded-md bg-[#131314] border border-[#353436] text-xs font-mono text-[#A1A1AA] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingPrune(true)}
                disabled={pruning || selectedPruneList.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-red-950/50 border border-red-500/50 hover:border-red-400 text-xs font-mono text-red-200 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Prune Selected ({selectedPruneList.length})
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href={`/xr-world/virtual-tour/tour-builder?project=${encodeURIComponent(projectId)}`}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-md bg-[#131314] border border-[#353436] hover:border-[#63D7E8] text-xs font-mono text-[#dbfcff]"
            >
              <span>Open in Tour Builder</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#63D7E8]" />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-md bg-[#131314] border border-[#353436] text-xs font-mono text-[#A1A1AA] hover:text-white cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleSaveSettings}
              disabled={savingSettings || loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#63D7E8] text-[#131314] text-xs font-mono font-bold hover:bg-[#dbfcff] disabled:opacity-50 cursor-pointer"
            >
              {savingSettings && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Viewer &amp; Node Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
