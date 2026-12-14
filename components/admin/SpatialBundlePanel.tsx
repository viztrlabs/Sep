'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertCircle,
  ArrowUpRight,
  Box,
  Check,
  CheckCircle2,
  Cloud,
  Compass,
  Copy,
  FileArchive,
  FolderOpen,
  FolderUp,
  Globe,
  Headset,
  History,
  Layers,
  Link2,
  Loader2,
  Package,
  QrCode,
  Settings2,
  Smartphone,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import AssetPrunerModal from '@/components/admin/AssetPrunerModal';
import {
  SPATIAL_BUNDLE_SERVICES,
  SPATIAL_BUNDLE_SERVICE_ORDER,
  type SpatialBundleServiceKey,
  type SpatialProjectRecord,
} from '@/lib/spatial/types';
import {
  validateUnifiedSpatialBundle,
  type BundleValidationResult,
} from '@/lib/spatial/pano-xml';
import {
  ADAPTIVE_UPLOAD_RETRY_DELAYS_MS,
  spatialFetchJson,
} from '@/lib/spatial/safe-fetch';
import type { GoogleDriveItem } from '@/lib/spatial/google-drive';
import type { GoogleDriveClientSession } from '@/components/admin/GoogleDriveStorageModal';
import type { SpatialStorageProviderId, StorageProviderHealth } from '@/lib/storage/dual-storage';

interface WebkitFileEntry {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  fullPath: string;
  file?: (cb: (f: File) => void, err?: (e: unknown) => void) => void;
  createReader?: () => {
    readEntries: (cb: (entries: WebkitFileEntry[]) => void, err?: (e: unknown) => void) => void;
  };
}

async function readDirectoryEntryRecursive(
  entry: WebkitFileEntry,
  prefix = ''
): Promise<Array<{ file: File; relativePath: string }>> {
  if (entry.isFile && entry.file) {
    const file = await new Promise<File>((resolve, reject) => {
      entry.file!(resolve, reject);
    });
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    return [{ file, relativePath: rel }];
  }
  if (entry.isDirectory && entry.createReader) {
    const reader = entry.createReader();
    const collected: Array<{ file: File; relativePath: string }> = [];
    const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
    while (true) {
      const batch = await new Promise<WebkitFileEntry[]>((resolve, reject) => {
        reader.readEntries(resolve, reject);
      });
      if (!batch.length) break;
      for (const child of batch) {
        const nested = await readDirectoryEntryRecursive(child, nextPrefix);
        collected.push(...nested);
      }
    }
    return collected;
  }
  return [];
}

interface StagedSpatialBundle {
  mode: 'zip' | 'files';
  zipFile?: File;
  files: Array<{ file: File; relativePath: string }>;
  validation: BundleValidationResult;
  selectedEntryFile: string;
}

const BUNDLE_SERVICE_ICONS: Record<
  SpatialBundleServiceKey,
  React.ComponentType<{ className?: string }>
> = {
  virtual_tour: Compass,
  virtual_reality: Headset,
  webxr: Box,
  webar: Smartphone,
  vizsplat: Sparkles,
};

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    });
  } catch {
    return iso;
  }
}

interface SpatialBundlePanelProps {
  project: SpatialProjectRecord;
  storageHealth: StorageProviderHealth | null;
  defaultProvider: SpatialStorageProviderId;
  onBundleActivated: (updatedProject: SpatialProjectRecord) => void;
  onCopyUrl: (url: string) => void;
  onOpenQr: (title: string, url: string) => void;
  copiedUrl: string | null;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  driveSession?: GoogleDriveClientSession;
  selectedDriveItem?: GoogleDriveItem | null;
  onClearSelectedDriveItem?: () => void;
  onOpenDriveConfig?: () => void;
  onOpenDriveBrowser?: (folderId?: string) => void;
}

const MAX_FILES_PER_BATCH = 8;
const MAX_BYTES_PER_BATCH = 900 * 1024; // <= 900 KB total payload per batch keeps every request well under Cloud Run / proxy caps
const SINGLE_FILE_CHUNK_BYTES = 900 * 1024; // 900 KB raw binary slices for any file > 900 KB
const INTER_BATCH_PACING_MS = 80; // Gentle pacing between sequential requests prevents proxy saturation
const UPLOAD_RETRY_DELAYS_MS = ADAPTIVE_UPLOAD_RETRY_DELAYS_MS; // 8 adaptive retries up to 15s backoff

interface BatchUploadProgress {
  batchIndex: number;
  totalBatches: number;
  uploadedFiles: number;
  totalFiles: number;
  uploadedBytes: number;
  totalBytes: number;
  percent: number;
}

function isProviderConfigured(
  provider: SpatialStorageProviderId,
  health: StorageProviderHealth | null
): boolean {
  if (provider === 'local' || provider === 'google_drive') return true;
  if (!health) return false;
  if (provider === 'supabase') return health.supabase.configured;
  if (provider === 's3_r2') return health.s3_r2.configured;
  if (provider === 'dual') return health.dual.configured;
  return false;
}

function resolveDefaultStorageProvider(
  health: StorageProviderHealth | null,
  preferred?: SpatialStorageProviderId
): SpatialStorageProviderId {
  if (preferred && isProviderConfigured(preferred, health)) {
    return preferred;
  }
  if (health?.recommendedProvider && isProviderConfigured(health.recommendedProvider, health)) {
    return health.recommendedProvider;
  }
  return 'local';
}

const CLIENT_DRIVE_ID_RE = /^[a-zA-Z0-9_-]{5,128}$/;
const DEFAULT_SHARED_FLEET_DRIVE_URL =
  'https://drive.google.com/drive/folders/16pDJDfLq74ObJsKXIvGCnvKIft4djOgF?usp=sharing';
const DEFAULT_SHARED_FLEET_DRIVE_ID = '16pDJDfLq74ObJsKXIvGCnvKIft4djOgF';
const DEFAULT_SHARED_FLEET_BUNDLE_NAME = 'Luxury Villa 2050 — Full XR Suite';

function extractCleanDriveId(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (CLIENT_DRIVE_ID_RE.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host === 'drive.google.com' || host === 'docs.google.com') {
      const folderMatch = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]{5,128})/);
      if (folderMatch && CLIENT_DRIVE_ID_RE.test(folderMatch[1])) return folderMatch[1];
      const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{5,128})/);
      if (fileMatch && CLIENT_DRIVE_ID_RE.test(fileMatch[1])) return fileMatch[1];
      const idParam = parsed.searchParams.get('id');
      if (idParam && CLIENT_DRIVE_ID_RE.test(idParam)) return idParam;
    }
  } catch {
    // Not a URL; return trimmed input for server validation
  }
  return trimmed;
}

export default function SpatialBundlePanel({
  project,
  storageHealth,
  defaultProvider,
  onBundleActivated,
  onCopyUrl,
  onOpenQr,
  copiedUrl,
  onNotify,
  driveSession,
  selectedDriveItem,
  onClearSelectedDriveItem,
  onOpenDriveConfig,
  onOpenDriveBrowser,
}: SpatialBundlePanelProps) {
  const [bundleName, setBundleName] = useState<string>(
    project.activeBundle?.bundleName || ''
  );
  const [enabledServices, setEnabledServices] = useState<SpatialBundleServiceKey[]>(
    project.activeBundle?.enabledServices?.length
      ? project.activeBundle.enabledServices
      : ['virtual_tour', 'virtual_reality', 'webxr', 'webar', 'vizsplat']
  );
  const [storageProvider, setStorageProvider] = useState<SpatialStorageProviderId>(() =>
    resolveDefaultStorageProvider(storageHealth, defaultProvider)
  );
  const [driveSourceInput, setDriveSourceInput] = useState<string>(
    driveSession?.sharedFolderId || ''
  );
  const [releaseNotes, setReleaseNotes] = useState('');
  const [staged, setStaged] = useState<StagedSpatialBundle | null>(null);
  const [phase, setPhase] = useState<'idle' | 'inspecting' | 'uploading' | 'error'>('idle');
  const [feedback, setFeedback] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState<BatchUploadProgress | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const zipInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const setFolderInputRef = useCallback((el: HTMLInputElement | null) => {
    folderInputRef.current = el;
    if (el) {
      el.setAttribute('webkitdirectory', '');
      el.setAttribute('directory', '');
    }
  }, []);

  // Sync selected Google Drive item ID into the Drive source input when picked from the modal
  const pickedDriveId = selectedDriveItem?.id || '';
  const pickedDriveName = selectedDriveItem?.name || '';
  useEffect(() => {
    if (pickedDriveId) {
      setDriveSourceInput(pickedDriveId);
      setStorageProvider('google_drive');
      setBundleName((prev) =>
        prev.trim() ? prev : pickedDriveName.replace(/\.zip$/i, '').trim()
      );
      setPhase('idle');
      setFeedback(`Google Drive source ready: ${pickedDriveName} (${pickedDriveId})`);
    }
  }, [pickedDriveId, pickedDriveName]);

  // Automatically default Storage Target to active Hosting Server (Instant Local)
  // whenever Supabase/R2 env keys are not yet configured, without overriding explicit Google Drive selection.
  const supabaseReady = Boolean(storageHealth?.supabase.configured);
  const r2Ready = Boolean(storageHealth?.s3_r2.configured);
  const dualReady = Boolean(storageHealth?.dual.configured);
  const recommendedProvider = storageHealth?.recommendedProvider || 'local';

  // Public URL & Editor Settings state
  const [editorSlug, setEditorSlug] = useState<string>(project.slug);
  const [editorVisibility, setEditorVisibility] = useState<'public' | 'client_only' | 'private'>(
    project.tracks.virtual_tour?.visibility || 'public'
  );
  const [editorAccessCode, setEditorAccessCode] = useState<string>(
    project.tracks.virtual_tour?.accessCode || ''
  );
  const [editorEntryUrl, setEditorEntryUrl] = useState<string>(
    project.activeBundle?.bundleReleaseUrl || ''
  );
  const [savingUrlSettings, setSavingUrlSettings] = useState(false);

  useEffect(() => {
    setEditorSlug(project.slug);
    setEditorVisibility(project.tracks.virtual_tour?.visibility || 'public');
    setEditorAccessCode(project.tracks.virtual_tour?.accessCode || '');
    setEditorEntryUrl(project.activeBundle?.bundleReleaseUrl || '');
  }, [
    project.id,
    project.slug,
    project.tracks.virtual_tour?.visibility,
    project.tracks.virtual_tour?.accessCode,
    project.activeBundle?.bundleReleaseUrl,
  ]);

  const handleSavePublicUrlSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUrlSettings(true);
    try {
      const bodyPayload = JSON.stringify({
        canonicalSlug: editorSlug.trim() || project.slug,
        visibility: editorVisibility,
        accessCode: editorVisibility === 'client_only' ? editorAccessCode.trim() : '',
        bundleReleaseUrl: editorEntryUrl.trim() || undefined,
      });
      const parsed = await spatialFetchJson<{
        success?: boolean;
        project?: SpatialProjectRecord;
        error?: string;
      }>(`/api/spatial/projects/${encodeURIComponent(project.id)}/bundle`, () => ({
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: bodyPayload,
      }));
      if (!parsed.ok || !parsed.data?.project) {
        throw new Error(parsed.data?.error || parsed.errorMessage || 'Failed to save public URL settings.');
      }
      onBundleActivated(parsed.data.project);
      onNotify('Public URL & editor settings saved.', 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save public URL settings.',
        'error'
      );
    } finally {
      setSavingUrlSettings(false);
    }
  };

  useEffect(() => {
    const checkConfigured = (provider: SpatialStorageProviderId): boolean => {
      if (provider === 'local' || provider === 'google_drive') return true;
      if (provider === 'supabase') return supabaseReady;
      if (provider === 's3_r2') return r2Ready;
      if (provider === 'dual') return dualReady;
      return false;
    };
    const safeRecommended: SpatialStorageProviderId = checkConfigured(recommendedProvider)
      ? recommendedProvider
      : 'local';

    setStorageProvider((current) => {
      if (current === 'google_drive') return current;
      if (current === 'local') {
        return defaultProvider && defaultProvider !== 'google_drive' && checkConfigured(defaultProvider)
          ? defaultProvider
          : safeRecommended;
      }
      if (!checkConfigured(current)) {
        return safeRecommended;
      }
      return current;
    });
  }, [supabaseReady, r2Ready, dualReady, recommendedProvider, defaultProvider]);

  const activeBundleId = project.activeBundle?.id;
  const activeBundleName = project.activeBundle?.bundleName || '';
  const activeBundleServicesKey = (project.activeBundle?.enabledServices || []).join(',');

  useEffect(() => {
    setBundleName(activeBundleName);
    setEnabledServices(
      activeBundleServicesKey
        ? (activeBundleServicesKey.split(',') as SpatialBundleServiceKey[])
        : ['virtual_tour', 'virtual_reality', 'webxr', 'webar', 'vizsplat']
    );
    setStaged(null);
    setPhase('idle');
    setFeedback('');
    setUploadProgress(null);
  }, [project.id, activeBundleId, activeBundleName, activeBundleServicesKey]);

  const toggleService = (key: SpatialBundleServiceKey) => {
    setEnabledServices((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const inspectZipFile = async (zipFile: File) => {
    setPhase('inspecting');
    setFeedback(`Inspecting ${zipFile.name}...`);
    try {
      const archive = await JSZip.loadAsync(zipFile);
      const entries: Array<{ relativePath: string; sizeBytes: number }> = [];
      let panoXmlContent: string | null = null;

      for (const entry of Object.values(archive.files)) {
        if (entry.dir) continue;
        const uncompressed =
          (entry as unknown as { _data?: { uncompressedSize?: number } })._data
            ?.uncompressedSize ?? 0;
        entries.push({
          relativePath: entry.name,
          sizeBytes: uncompressed > 0 ? uncompressed : 1024,
        });
        const lower = entry.name.replace(/\\/g, '/').toLowerCase();
        if (lower === 'pano.xml' || lower.endsWith('/pano.xml')) {
          panoXmlContent = await entry.async('string');
        }
      }

      const validation = validateUnifiedSpatialBundle(entries, panoXmlContent);
      setStaged({
        mode: 'zip',
        zipFile,
        files: [],
        validation,
        selectedEntryFile: validation.entryFile || 'index.html',
      });
      setPhase(validation.valid ? 'idle' : 'error');
      setFeedback(
        validation.valid
          ? `Ready: ${validation.entries.length} files (${formatBytes(zipFile.size)} archive)`
          : validation.errors[0] || 'Bundle validation failed.'
      );
    } catch (err) {
      setPhase('error');
      setFeedback(err instanceof Error ? err.message : 'Unable to read ZIP archive.');
    }
  };

  const inspectFolderFiles = async (items: Array<{ file: File; relativePath: string }>) => {
    if (items.length === 0) return;
    if (items.length === 1 && items[0].file.name.toLowerCase().endsWith('.zip')) {
      await inspectZipFile(items[0].file);
      return;
    }

    setPhase('inspecting');
    setFeedback(`Inspecting ${items.length} file(s)...`);
    try {
      let panoXmlContent: string | null = null;
      const panoItem = items.find((i) => {
        const lower = i.relativePath.replace(/\\/g, '/').toLowerCase();
        return lower === 'pano.xml' || lower.endsWith('/pano.xml');
      });
      if (panoItem) {
        panoXmlContent = await panoItem.file.text();
      }

      const validation = validateUnifiedSpatialBundle(
        items.map((i) => ({ relativePath: i.relativePath, sizeBytes: i.file.size })),
        panoXmlContent
      );
      setStaged({
        mode: 'files',
        files: items,
        validation,
        selectedEntryFile: validation.entryFile || 'index.html',
      });
      setPhase(validation.valid ? 'idle' : 'error');
      setFeedback(
        validation.valid
          ? `Ready: ${validation.entries.length} files (${formatBytes(validation.totalBytes)})`
          : validation.errors[0] || 'Bundle validation failed.'
      );
    } catch (err) {
      setPhase('error');
      setFeedback(err instanceof Error ? err.message : 'Unable to inspect uploaded folder.');
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);

    const dtItems = e.dataTransfer.items;
    if (dtItems && dtItems.length > 0) {
      const collected: Array<{ file: File; relativePath: string }> = [];
      for (let i = 0; i < dtItems.length; i++) {
        const item = dtItems[i];
        const entry = (
          item as unknown as { webkitGetAsEntry?: () => WebkitFileEntry | null }
        ).webkitGetAsEntry?.();
        if (entry) {
          const nested = await readDirectoryEntryRecursive(entry);
          collected.push(...nested);
        } else {
          const f = item.getAsFile();
          if (f) collected.push({ file: f, relativePath: f.name });
        }
      }
      if (collected.length > 0) {
        await inspectFolderFiles(collected);
        return;
      }
    }

    const fallbackFiles = Array.from(e.dataTransfer.files || []).map((f) => ({
      file: f,
      relativePath:
        (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name,
    }));
    if (fallbackFiles.length > 0) {
      await inspectFolderFiles(fallbackFiles);
    }
  };

  const handleZipChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) await inspectZipFile(file);
  };

  const handleFolderChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files || []);
    e.target.value = '';
    if (!list.length) return;
    await inspectFolderFiles(
      list.map((f) => ({
        file: f,
        relativePath:
          (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name,
      }))
    );
  };

  const isGoogleDriveMode = storageProvider === 'google_drive';
  const normalizedDriveId = useMemo(
    () => extractCleanDriveId(driveSourceInput),
    [driveSourceInput]
  );

  const handleUseSharedFleetLink = () => {
    setStorageProvider('google_drive');
    setDriveSourceInput(DEFAULT_SHARED_FLEET_DRIVE_URL);
    setBundleName((prev) => (prev.trim() ? prev : DEFAULT_SHARED_FLEET_BUNDLE_NAME));
    setEnabledServices([...SPATIAL_BUNDLE_SERVICE_ORDER]);
    onClearSelectedDriveItem?.();
    setPhase('idle');
    setFeedback(
      `Loaded Shared Fleet folder (${DEFAULT_SHARED_FLEET_DRIVE_ID}). Click Save & Activate Bundle Services to import.`
    );
  };

  const canSubmit = useMemo(() => {
    if (phase === 'uploading' || phase === 'inspecting') return false;
    if (!bundleName.trim() || enabledServices.length === 0) return false;
    if (isGoogleDriveMode) {
      return normalizedDriveId.length > 0;
    }
    return Boolean(staged?.validation.valid);
  }, [bundleName, enabledServices.length, isGoogleDriveMode, normalizedDriveId, staged, phase]);

  const handleSaveAndActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundleName.trim()) {
      setFeedback('Enter a Bundle Name before activating.');
      setPhase('error');
      return;
    }
    if (enabledServices.length === 0) {
      setFeedback('Select at least one spatial service to activate.');
      setPhase('error');
      return;
    }

    const cleanName = bundleName.trim();

    // =========================================================================
    // GOOGLE DRIVE (SHARED FLEET / PUBLIC LINK-SHARED) DIRECT SYNC PATH
    // =========================================================================
    if (storageProvider === 'google_drive') {
      const targetDriveId = extractCleanDriveId(driveSourceInput);
      if (!targetDriveId) {
        setFeedback('Select a Shared Drive folder/.zip or enter a Google Drive File/Folder ID first.');
        setPhase('error');
        return;
      }

      // Immediately clear any prior error banner and begin syncing
      setPhase('uploading');
      setUploadProgress(null);
      setFeedback(`Syncing "${cleanName}" from Google Drive (${targetDriveId}) into hosted spatial storage...`);

      try {
        const syncPayload = JSON.stringify({
          projectId: project.id,
          projectSlug: project.slug,
          bundleName: cleanName,
          enabledServices,
          driveFileId: targetDriveId,
          releaseNotes: releaseNotes.trim() || undefined,
        });

        const syncParsed = await spatialFetchJson<{
          success?: boolean;
          setupRequired?: boolean;
          authMode?: 'oauth' | 'service_account' | 'public_link';
          project?: SpatialProjectRecord;
          bundle?: {
            bundleName: string;
            version: number;
            enabledServices: SpatialBundleServiceKey[];
            fileCount: number;
            totalBytes: number;
          };
          error?: string;
        }>('/api/spatial/google-drive/sync', () => ({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(driveSession?.accessToken
              ? { 'X-Google-Drive-Token': driveSession.accessToken }
              : {}),
          },
          body: syncPayload,
        }));

        if (!syncParsed.ok || !syncParsed.data?.success || !syncParsed.data.project || !syncParsed.data.bundle) {
          throw new Error(
            syncParsed.errorMessage ||
              syncParsed.data?.error ||
              'Google Drive Spatial Bundle sync failed.'
          );
        }

        const activatedBundle = syncParsed.data.bundle;
        onBundleActivated(syncParsed.data.project);
        onClearSelectedDriveItem?.();
        setReleaseNotes('');
        setPhase('idle');
        setFeedback(
          `Synced & activated "${activatedBundle.bundleName}" v${activatedBundle.version} from Google Drive (${activatedBundle.fileCount} files · ${formatBytes(activatedBundle.totalBytes)}).`
        );
        onNotify(
          `Google Drive bundle "${activatedBundle.bundleName}" v${activatedBundle.version} is live across ${activatedBundle.enabledServices
            .map((k: SpatialBundleServiceKey) => SPATIAL_BUNDLE_SERVICES[k].shortLabel)
            .join(' · ')}.`,
          'success'
        );
        setPrunerVersion(activatedBundle.version);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Google Drive bundle sync failed.';
        setPhase('error');
        setFeedback(msg);
        onNotify(msg, 'error');
      }
      return;
    }

    if (!staged || !staged.validation.valid) {
      setFeedback('Attach a valid Pano2VR .zip archive or folder first.');
      setPhase('error');
      return;
    }

    const effectiveTarget = resolveDefaultStorageProvider(storageHealth, storageProvider);

    setPhase('uploading');
    setUploadProgress(null);
    setFeedback(`Preparing "${cleanName}" for batched upload...`);

    try {
      // 1. Collect normalized file blobs (extracting ZIP client-side if ZIP mode so every request stays small)
      const uploadItems: Array<{ relativePath: string; blob: Blob; sizeBytes: number }> = [];

      if (staged.mode === 'zip' && staged.zipFile) {
        setFeedback(`Unpacking ${staged.zipFile.name} for chunked upload...`);
        const archive = await JSZip.loadAsync(staged.zipFile);
        for (const entry of staged.validation.entries) {
          const zipEntry = archive.file(entry.originalPath);
          if (!zipEntry) continue;
          const blob = await zipEntry.async('blob');
          uploadItems.push({
            relativePath: entry.relativePath,
            blob,
            sizeBytes: blob.size,
          });
        }
      } else {
        const byOriginal = new Map<string, File>();
        for (const item of staged.files) {
          byOriginal.set(item.relativePath, item.file);
        }
        for (const entry of staged.validation.entries) {
          const file = byOriginal.get(entry.originalPath);
          if (!file) continue;
          uploadItems.push({
            relativePath: entry.relativePath,
            blob: file,
            sizeBytes: file.size,
          });
        }
      }

      if (uploadItems.length === 0) {
        throw new Error('No validated files found to upload.');
      }

      const totalFiles = uploadItems.length;
      const totalBytes = uploadItems.reduce((sum, item) => sum + item.sizeBytes, 0);

      // 2. Plan small sequential batches (<= 15 tiny files & <= 2 MB payload; slice any file > 1.5 MB into 1.5 MB chunks)
      type UploadTask =
        | {
            kind: 'batch';
            items: Array<{ relativePath: string; blob: Blob; sizeBytes: number }>;
            bytes: number;
          }
        | {
            kind: 'chunk';
            relativePath: string;
            blob: Blob;
            chunkIndex: number;
            totalChunks: number;
            offset: number;
            bytes: number;
            isFinalChunk: boolean;
          };

      const tasks: UploadTask[] = [];
      let currentBatch: Array<{ relativePath: string; blob: Blob; sizeBytes: number }> = [];
      let currentBatchBytes = 0;

      const flushBatch = () => {
        if (currentBatch.length > 0) {
          tasks.push({
            kind: 'batch',
            items: currentBatch,
            bytes: currentBatchBytes,
          });
          currentBatch = [];
          currentBatchBytes = 0;
        }
      };

      for (const item of uploadItems) {
        if (item.sizeBytes > SINGLE_FILE_CHUNK_BYTES) {
          flushBatch();
          const totalChunks = Math.ceil(item.sizeBytes / SINGLE_FILE_CHUNK_BYTES);
          for (let c = 0; c < totalChunks; c++) {
            const start = c * SINGLE_FILE_CHUNK_BYTES;
            const end = Math.min(item.sizeBytes, start + SINGLE_FILE_CHUNK_BYTES);
            const slice = item.blob.slice(start, end);
            tasks.push({
              kind: 'chunk',
              relativePath: item.relativePath,
              blob: slice,
              chunkIndex: c,
              totalChunks,
              offset: start,
              bytes: slice.size,
              isFinalChunk: c === totalChunks - 1,
            });
          }
        } else {
          if (
            currentBatch.length >= MAX_FILES_PER_BATCH ||
            (currentBatch.length > 0 && currentBatchBytes + item.sizeBytes > MAX_BYTES_PER_BATCH)
          ) {
            flushBatch();
          }
          currentBatch.push(item);
          currentBatchBytes += item.sizeBytes;
        }
      }
      flushBatch();

      const totalBatches = tasks.length;

      // 3. Check resumable staging session OR initialize a fresh immutable version + /tmp staging ID
      const resumeStorageKey = `viztr_bundle_resume_${project.id}`;
      const uploadFingerprint = `${cleanName}|${totalFiles}|${totalBytes}|${effectiveTarget}`;
      let reservedVersion = 0;
      let uploadId = '';
      let resolvedProvider: SpatialStorageProviderId = effectiveTarget;
      const accumulatedWarnings = new Set<string>();
      let serverCommittedFiles: Record<string, number> = {};

      const queryCommittedOffsets = async (
        activeUploadId: string,
        waitForWakeup = false
      ): Promise<{ exists: boolean; fileCount: number; files: Record<string, number> } | null> => {
        if (!activeUploadId) return null;
        const statusRes = await spatialFetchJson<{
          success?: boolean;
          exists?: boolean;
          fileCount?: number;
          files?: Record<string, number>;
        }>(
          `/api/spatial/upload?uploadId=${encodeURIComponent(activeUploadId)}`,
          () => ({ method: 'GET' }),
          {
            retryDelaysMs: waitForWakeup ? [4000, 6000, 10000, 10000] : [],
          }
        );
        if (!statusRes.ok || !statusRes.data?.success) return null;
        return {
          exists: Boolean(statusRes.data.exists),
          fileCount: Number(statusRes.data.fileCount || 0),
          files: statusRes.data.files || {},
        };
      };

      if (effectiveTarget === 'local' && typeof window !== 'undefined') {
        try {
          const rawSaved = window.sessionStorage.getItem(resumeStorageKey);
          if (rawSaved) {
            const saved = JSON.parse(rawSaved) as {
              fingerprint?: string;
              uploadId?: string;
              version?: number;
              storageProvider?: SpatialStorageProviderId;
            };
            if (
              saved.fingerprint === uploadFingerprint &&
              saved.uploadId &&
              typeof saved.version === 'number' &&
              saved.version >= 1
            ) {
              setFeedback('Checking previously staged upload progress for instant resume...');
              const existing = await queryCommittedOffsets(saved.uploadId, true);
              if (existing && existing.exists && existing.fileCount > 0) {
                reservedVersion = saved.version;
                uploadId = saved.uploadId;
                resolvedProvider = saved.storageProvider || 'local';
                serverCommittedFiles = existing.files;
                setFeedback(
                  `Resuming v${reservedVersion} (${existing.fileCount} staged file(s) already on server)...`
                );
              }
            }
          }
        } catch {
          // Ignore malformed sessionStorage resume state
        }
      }

      if (!reservedVersion || !uploadId) {
        setFeedback(`Initializing Spatial Bundle vNext for "${cleanName}"...`);
        const initPayload = JSON.stringify({
          mode: 'init',
          projectId: project.id,
          projectSlug: project.slug,
          bundleName: cleanName,
          enabledServices,
          storageProvider: effectiveTarget,
        });
        const initParsed = await spatialFetchJson<{
          success?: boolean;
          version?: number;
          uploadId?: string;
          storagePrefix?: string;
          storageProvider?: SpatialStorageProviderId;
          warnings?: string[];
          error?: string;
        }>(
          '/api/spatial/upload',
          () => ({
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: initPayload,
          }),
          { retryDelaysMs: UPLOAD_RETRY_DELAYS_MS }
        );

        if (!initParsed.ok || !initParsed.data?.success || !initParsed.data.version) {
          throw new Error(
            initParsed.errorMessage || initParsed.data?.error || 'Failed to initialize Spatial Bundle upload.'
          );
        }

        reservedVersion = initParsed.data.version;
        uploadId = initParsed.data.uploadId || `${project.slug}-v${reservedVersion}`;
        resolvedProvider = initParsed.data.storageProvider || effectiveTarget;
        for (const w of initParsed.data.warnings || []) {
          accumulatedWarnings.add(w);
        }

        if (resolvedProvider === 'local' && typeof window !== 'undefined') {
          try {
            window.sessionStorage.setItem(
              resumeStorageKey,
              JSON.stringify({
                fingerprint: uploadFingerprint,
                uploadId,
                version: reservedVersion,
                storageProvider: resolvedProvider,
              })
            );
          } catch {
            // Ignore sessionStorage quota errors
          }
        }
      }

      // 4. Stream chunks & batches sequentially with raw octet-stream, Starting Server recovery & offset resume
      let completedFiles = 0;
      let completedBytes = 0;
      let entryPublicUrl: string | undefined;
      let entryMirrorUrl: string | undefined;
      const uploadedManifestMap = new Map<string, number>();
      let serverRestartObserved = false;

      const isTaskAlreadyCommitted = (
        task: UploadTask,
        committed: Record<string, number>
      ): boolean => {
        if (task.kind === 'chunk') {
          const onDisk = committed[task.relativePath];
          return typeof onDisk === 'number' && onDisk >= task.offset + task.bytes;
        }
        return task.items.every((item) => {
          const onDisk = committed[item.relativePath];
          return typeof onDisk === 'number' && onDisk >= item.sizeBytes;
        });
      };

      const recordCompletedTask = (
        task: UploadTask,
        writtenList?: Array<{
          relativePath: string;
          sizeBytes: number;
          publicUrl: string;
          mirrorUrl?: string;
          completed: boolean;
        }>,
        countTowardsProgress = true
      ) => {
        for (const written of writtenList || []) {
          if (written.completed && written.relativePath === staged.selectedEntryFile && written.publicUrl) {
            entryPublicUrl = written.publicUrl;
            entryMirrorUrl = written.mirrorUrl;
          }
        }
        if (countTowardsProgress) {
          completedBytes += task.bytes;
          if (task.kind === 'batch') {
            completedFiles += task.items.length;
          } else if (task.isFinalChunk) {
            completedFiles += 1;
          }
        }
        if (task.kind === 'batch') {
          for (const item of task.items) {
            uploadedManifestMap.set(item.relativePath, item.sizeBytes);
          }
        } else if (task.isFinalChunk) {
          const fullItem = uploadItems.find((u) => u.relativePath === task.relativePath);
          uploadedManifestMap.set(task.relativePath, fullItem?.sizeBytes || task.bytes);
        }
      };

      const sendTaskToServer = async (
        taskIndex: number,
        task: UploadTask,
        labelPrefix = 'Uploading batch'
      ) => {
        const taskLabel =
          task.kind === 'chunk'
            ? `${task.relativePath} @ ${formatBytes(task.offset)}`
            : `${task.items[0]?.relativePath || 'files'}${
                task.items.length > 1 ? ` +${task.items.length - 1} more` : ''
              }`;

        const useRawOctetStream =
          task.kind === 'chunk' || (task.kind === 'batch' && task.items.length === 1);

        const buildBatchRequestInit = (): RequestInit => {
          if (useRawOctetStream) {
            const singleItem = task.kind === 'chunk' ? null : task.items[0];
            const relativePath = task.kind === 'chunk' ? task.relativePath : singleItem!.relativePath;
            const payloadBlob = task.kind === 'chunk' ? task.blob : singleItem!.blob;
            const byteOffset = task.kind === 'chunk' ? task.offset : 0;
            const chunkIdx = task.kind === 'chunk' ? task.chunkIndex : 0;
            const totalChunkCount = task.kind === 'chunk' ? task.totalChunks : 1;

            return {
              method: 'POST',
              headers: {
                'Content-Type': 'application/octet-stream',
                'X-Upload-Id': uploadId,
                'X-Project-Id': project.id,
                'X-Project-Slug': project.slug,
                'X-Bundle-Version': String(reservedVersion),
                'X-Storage-Provider': resolvedProvider,
                'X-File-Path': encodeURIComponent(relativePath),
                'X-Byte-Offset': String(byteOffset),
                'X-Chunk-Index': String(chunkIdx),
                'X-Total-Chunks': String(totalChunkCount),
                'X-Batch-Index': String(taskIndex),
                'X-Total-Batches': String(totalBatches),
              },
              body: payloadBlob,
            };
          }

          const batchForm = new FormData();
          batchForm.append('mode', 'batch');
          batchForm.append('projectId', project.id);
          batchForm.append('projectSlug', project.slug);
          batchForm.append('bundleName', cleanName);
          batchForm.append('version', String(reservedVersion));
          batchForm.append('uploadId', uploadId);
          batchForm.append('storageProvider', resolvedProvider);
          batchForm.append('batchIndex', String(taskIndex));
          batchForm.append('totalBatches', String(totalBatches));
          batchForm.append('chunkIndex', '0');
          batchForm.append('totalChunks', '1');
          for (const item of task.items) {
            const baseName = item.relativePath.split('/').pop() || 'file.bin';
            batchForm.append('files', item.blob, baseName);
            batchForm.append('relativePaths', item.relativePath);
          }
          return {
            method: 'POST',
            body: batchForm,
          };
        };

        const batchParsed = await spatialFetchJson<{
          success?: boolean;
          uploaded?: Array<{
            relativePath: string;
            sizeBytes: number;
            publicUrl: string;
            mirrorUrl?: string;
            completed: boolean;
          }>;
          warnings?: string[];
          error?: string;
        }>('/api/spatial/upload', buildBatchRequestInit, {
          retryDelaysMs: UPLOAD_RETRY_DELAYS_MS,
          onRetry: ({ attempt, maxAttempts, delayMs, reason, isStartingServer }) => {
            if (isStartingServer) serverRestartObserved = true;
            setFeedback(
              isStartingServer
                ? `Server restarting at batch ${taskIndex + 1}/${totalBatches} (${taskLabel}) — waiting ${(delayMs / 1000).toFixed(0)}s for server wake-up (${attempt}/${maxAttempts})...`
                : `${labelPrefix} ${taskIndex + 1}/${totalBatches} paused (${taskLabel}) — verifying server offset & retrying (${attempt}/${maxAttempts}) in ${(delayMs / 1000).toFixed(1)}s (${reason})...`
            );
          },
          verifyAlreadyCommitted:
            resolvedProvider === 'local'
              ? async ({ isStartingServer }) => {
                  if (isStartingServer) serverRestartObserved = true;
                  const status = await queryCommittedOffsets(uploadId, false);
                  if (!status) {
                    // Server is still returning HTML ("Starting Server...") — keep waiting cleanly
                    return 'wait';
                  }
                  serverCommittedFiles = status.files;
                  if (!status.exists) {
                    serverRestartObserved = true;
                    return 'retry';
                  }
                  return isTaskAlreadyCommitted(task, status.files) ? 'committed' : 'retry';
                }
              : undefined,
        });

        if (!batchParsed.ok || !batchParsed.data?.success) {
          const detail =
            batchParsed.errorMessage ||
            batchParsed.data?.error ||
            'Connection dropped (Failed to fetch)';
          throw new Error(
            `Network dropped on batch ${taskIndex + 1}/${totalBatches} (${taskLabel}): ${detail}`
          );
        }

        for (const w of batchParsed.data.warnings || []) {
          accumulatedWarnings.add(w);
        }

        return batchParsed.data.uploaded;
      };

      for (let i = 0; i < totalBatches; i++) {
        const task = tasks[i];

        // Skip any chunk/batch already safely committed in `.viztr-staging/[uploadId]`
        if (resolvedProvider === 'local' && isTaskAlreadyCommitted(task, serverCommittedFiles)) {
          recordCompletedTask(task, undefined, true);
          continue;
        }

        const prePercent =
          totalBytes > 0 ? Math.min(98, Math.round((completedBytes / totalBytes) * 100)) : 0;

        setUploadProgress({
          batchIndex: i + 1,
          totalBatches,
          uploadedFiles: completedFiles,
          totalFiles,
          uploadedBytes: completedBytes,
          totalBytes,
          percent: prePercent,
        });
        setFeedback(
          `Uploading batch ${i + 1} / ${totalBatches} · ${formatBytes(completedBytes)} / ${formatBytes(totalBytes)} (${completedFiles} / ${totalFiles} files)...`
        );

        const uploadedList = await sendTaskToServer(i, task, 'Uploading batch');
        recordCompletedTask(task, uploadedList, true);

        const postPercent =
          totalBytes > 0 ? Math.min(99, Math.round((completedBytes / totalBytes) * 100)) : 99;
        setUploadProgress({
          batchIndex: i + 1,
          totalBatches,
          uploadedFiles: completedFiles,
          totalFiles,
          uploadedBytes: completedBytes,
          totalBytes,
          percent: postPercent,
        });

        if (i < totalBatches - 1) {
          await new Promise((resolve) => setTimeout(resolve, INTER_BATCH_PACING_MS));
        }
      }

      // 4b. Post-upload completeness reconciliation: if the server restarted mid-upload and wiped
      // any earlier staged files, re-stream ONLY those missing chunks/files from memory before finalize!
      if (resolvedProvider === 'local') {
        const preFinalizeCheck = await queryCommittedOffsets(uploadId, true);
        if (preFinalizeCheck) {
          serverCommittedFiles = preFinalizeCheck.files;
          const missingTaskIndices: number[] = [];
          for (let idx = 0; idx < totalBatches; idx++) {
            if (!isTaskAlreadyCommitted(tasks[idx], serverCommittedFiles)) {
              missingTaskIndices.push(idx);
            }
          }
          if (missingTaskIndices.length > 0) {
            setFeedback(
              serverRestartObserved
                ? `Server restarted during upload — restoring ${missingTaskIndices.length} missing batch(es) from browser memory...`
                : `Verifying staged integrity — restoring ${missingTaskIndices.length} incomplete batch(es)...`
            );
            for (let m = 0; m < missingTaskIndices.length; m++) {
              const idx = missingTaskIndices[m];
              setFeedback(
                `Restoring batch ${m + 1}/${missingTaskIndices.length} after server restart...`
              );
              const restored = await sendTaskToServer(idx, tasks[idx], 'Restoring batch');
              recordCompletedTask(tasks[idx], restored, false);
              if (m < missingTaskIndices.length - 1) {
                await new Promise((resolve) => setTimeout(resolve, INTER_BATCH_PACING_MS));
              }
            }
          }
        }
      }

      const uploadedManifest = Array.from(uploadedManifestMap.entries()).map(
        ([relativePath, sizeBytes]) => ({ relativePath, sizeBytes })
      );

      // 5. Finalize bundle: atomically commit staged files & activate all ticked services
      setFeedback(
        `Finalizing "${cleanName}" v${reservedVersion} (${totalFiles} files) and activating ${enabledServices.length} spatial service(s)...`
      );
      const finalizePayload = JSON.stringify({
        mode: 'finalize',
        projectId: project.id,
        projectSlug: project.slug,
        version: reservedVersion,
        uploadId,
        bundleName: cleanName,
        enabledServices,
        storageProvider: resolvedProvider,
        entryFile: staged.selectedEntryFile,
        entryPublicUrl,
        entryMirrorUrl,
        releaseNotes: releaseNotes.trim() || undefined,
        uploadedFiles: uploadedManifest,
        warnings: Array.from(accumulatedWarnings),
      });
      const finalizeParsed = await spatialFetchJson<{
        success?: boolean;
        project?: SpatialProjectRecord;
        bundle?: {
          bundleName: string;
          version: number;
          enabledServices: SpatialBundleServiceKey[];
        };
        error?: string;
      }>(
        '/api/spatial/upload',
        () => ({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: finalizePayload,
        }),
        {
          retryDelaysMs: UPLOAD_RETRY_DELAYS_MS,
          onRetry: ({ attempt, maxAttempts, delayMs, isStartingServer }) => {
            setFeedback(
              isStartingServer
                ? `Waiting ${(delayMs / 1000).toFixed(0)}s for server wake-up before finalizing v${reservedVersion} (${attempt}/${maxAttempts})...`
                : `Retrying bundle finalization (${attempt}/${maxAttempts}) in ${(delayMs / 1000).toFixed(1)}s...`
            );
          },
        }
      );

      if (
        !finalizeParsed.ok ||
        !finalizeParsed.data?.success ||
        !finalizeParsed.data.project ||
        !finalizeParsed.data.bundle
      ) {
        throw new Error(
          finalizeParsed.errorMessage ||
            finalizeParsed.data?.error ||
            'Failed to finalize Spatial Bundle activation.'
        );
      }

      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.removeItem(resumeStorageKey);
        } catch {
          // Ignore storage errors
        }
      }

      const activatedBundle = finalizeParsed.data.bundle;
      if (finalizeParsed.data.project.activeBundle?.bundleReleaseUrl) {
        setEditorEntryUrl(finalizeParsed.data.project.activeBundle.bundleReleaseUrl);
      }
      onBundleActivated(finalizeParsed.data.project);
      setStaged(null);
      setReleaseNotes('');
      setUploadProgress(null);
      setPhase('idle');
      setFeedback(
        `Activated "${activatedBundle.bundleName}" v${activatedBundle.version} (${totalFiles} files · ${formatBytes(totalBytes)}) across ${activatedBundle.enabledServices.length} service(s).`
      );
      onNotify(
        `Spatial Bundle "${activatedBundle.bundleName}" v${activatedBundle.version} live across ${activatedBundle.enabledServices
          .map((k: SpatialBundleServiceKey) => SPATIAL_BUNDLE_SERVICES[k].shortLabel)
          .join(' · ')}.`,
        'success'
      );
      setPrunerVersion(activatedBundle.version);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Spatial Bundle activation failed.';
      setPhase('error');
      setUploadProgress(null);
      setFeedback(msg);
      onNotify(msg, 'error');
    }
  };

  const [prunerVersion, setPrunerVersion] = useState<number | null>(null);
  const bundleHistory = project.bundleHistory || [];
  const activeBundle = project.activeBundle || null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* LEFT COLUMN: BUNDLE CONFIGURATION & UNIFIED UPLOADER */}
      <div className="xl:col-span-7 space-y-6">
        <form
          onSubmit={handleSaveAndActivate}
          className="rounded-lg border border-[#353436] bg-[#201f20] overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-[#353436] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-md bg-[#131314] border border-[#353436] flex items-center justify-center text-[#63D7E8]">
                <Package className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-display font-bold text-white">
                  Spatial Bundle Activation
                </h3>
                <p className="text-[11px] font-mono text-[#A1A1AA]">
                  Upload one unified Pano2VR package and activate every ticked service automatically.
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-[#131314] border border-[#353436] text-[11px] font-mono text-[#dbfcff]">
              {enabledServices.length} / {SPATIAL_BUNDLE_SERVICE_ORDER.length} Services Selected
            </span>
          </div>

          <div className="p-5 space-y-5">
            {/* 1. Bundle Name */}
            <div className="space-y-1.5">
              <label
                htmlFor="spatial-bundle-name"
                className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA]"
              >
                1. Bundle Name
              </label>
              <input
                id="spatial-bundle-name"
                type="text"
                value={bundleName}
                onChange={(e) => setBundleName(e.target.value)}
                placeholder="Complete Architectural XR Bundle"
                className="w-full px-3.5 py-2.5 rounded-md bg-[#131314] border border-[#353436] text-sm font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#63D7E8]"
              />
            </div>

            {/* 2. Included Services Tick Options */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA]">
                  2. Included Services (Auto-Activated on Save)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEnabledServices([...SPATIAL_BUNDLE_SERVICE_ORDER])}
                    className="px-2 py-1 rounded-md bg-[#131314] border border-[#353436] hover:border-[#63D7E8] text-[10px] font-mono text-[#dbfcff] cursor-pointer"
                  >
                    Select All 5
                  </button>
                  <button
                    type="button"
                    onClick={() => setEnabledServices([])}
                    className="px-2 py-1 rounded-md bg-[#131314] border border-[#353436] hover:border-[#71717A] text-[10px] font-mono text-[#A1A1AA] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {SPATIAL_BUNDLE_SERVICE_ORDER.map((key) => {
                  const def = SPATIAL_BUNDLE_SERVICES[key];
                  const Icon = BUNDLE_SERVICE_ICONS[key];
                  const checked = enabledServices.includes(key);

                  return (
                    <button
                      key={key}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleService(key)}
                      className={`text-left p-3 rounded-md border transition-colors cursor-pointer flex items-start gap-2.5 ${
                        checked
                          ? 'bg-[#131314] border-[#63D7E8] text-white'
                          : 'bg-[#131314]/50 border-[#353436] text-[#A1A1AA] hover:border-[#71717A]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                          checked
                            ? 'bg-[#63D7E8] border-[#63D7E8] text-[#131314]'
                            : 'bg-[#201f20] border-[#353436] text-transparent'
                        }`}
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              checked ? 'text-[#dbfcff]' : 'text-[#71717A]'
                            }`}
                          />
                          <span className="text-xs font-mono font-bold truncate">
                            {def.label}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#71717A] leading-snug line-clamp-2">
                          {def.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Unified Pano2VR Package Upload Dropzone */}
            <div className="space-y-2">
              <span className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA]">
                3. Unified Pano2VR Package (.zip or Output Folder)
              </span>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-lg border border-dashed p-5 transition-colors ${
                  isDragging
                    ? 'border-[#63D7E8] bg-[#63D7E8]/10'
                    : 'border-[#353436] bg-[#131314]'
                }`}
              >
                <input
                  ref={zipInputRef}
                  type="file"
                  accept=".zip,application/zip"
                  onChange={handleZipChange}
                  className="hidden"
                />
                <input
                  ref={setFolderInputRef}
                  type="file"
                  multiple
                  onChange={handleFolderChange}
                  className="hidden"
                />

                <div className="flex flex-col items-center text-center space-y-3">
                  <div className="w-10 h-10 rounded-md bg-[#201f20] border border-[#353436] flex items-center justify-center text-[#dbfcff]">
                    <UploadCloud className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-mono font-semibold text-white">
                      Drop unified Pano2VR `.zip` archive or output folder here
                    </p>
                    <p className="text-[11px] font-mono text-[#71717A]">
                      Accepts index.html, pano.xml, .js, .css, tiles/, and bundled models/ (.sog, .glb, .gltf, .usdz, .ply, .splat, .spz, .bin)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => zipInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-xs font-mono text-white cursor-pointer"
                    >
                      <FileArchive className="w-3.5 h-3.5 text-[#63D7E8]" />
                      Select .ZIP Package
                    </button>
                    <button
                      type="button"
                      onClick={() => folderInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-xs font-mono text-white cursor-pointer"
                    >
                      <FolderUp className="w-3.5 h-3.5 text-[#63D7E8]" />
                      Select Pano2VR Folder
                    </button>
                  </div>
                </div>
              </div>

              {/* Staged Pre-Flight Inspection Summary */}
              {staged && (
                <div className="rounded-md border border-[#353436] bg-[#131314] p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      {staged.validation.valid ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <div className="text-xs font-mono text-white">
                        {staged.mode === 'zip'
                          ? staged.zipFile?.name
                          : `${staged.files.length} folder file(s)`}
                        <span className="text-[#71717A] ml-2">
                          {staged.validation.entries.length} validated ·{' '}
                          {formatBytes(staged.validation.totalBytes)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setStaged(null);
                        setPhase('idle');
                        setFeedback('');
                      }}
                      className="p-1 rounded-md text-[#71717A] hover:text-white cursor-pointer"
                      title="Remove staged bundle"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {staged.validation.valid && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] font-mono">
                      <div className="px-2.5 py-1.5 rounded-md bg-[#201f20] border border-[#353436] text-[#e5e2e3]">
                        Entry: <span className="text-[#dbfcff]">{staged.selectedEntryFile}</span>
                      </div>
                      <div className="px-2.5 py-1.5 rounded-md bg-[#201f20] border border-[#353436] text-[#e5e2e3]">
                        Pano XML:{' '}
                        <span className="text-[#dbfcff]">
                          {staged.validation.metadata.pano2vr?.xmlFound
                            ? `${staged.validation.metadata.pano2vr.nodeCount} node(s)`
                            : 'Direct HTML'}
                        </span>
                      </div>
                      <div className="px-2.5 py-1.5 rounded-md bg-[#201f20] border border-[#353436] text-[#e5e2e3]">
                        Bundled Models:{' '}
                        <span className="text-[#dbfcff]">
                          {staged.validation.metadata.detectedModelFiles?.length || 0} asset(s)
                        </span>
                      </div>
                    </div>
                  )}

                  {staged.validation.htmlCandidates.length > 1 && (
                    <div className="flex items-center gap-2 text-[11px] font-mono">
                      <span className="text-[#A1A1AA]">Entry HTML:</span>
                      <select
                        value={staged.selectedEntryFile}
                        onChange={(e) =>
                          setStaged((prev) =>
                            prev ? { ...prev, selectedEntryFile: e.target.value } : null
                          )
                        }
                        className="px-2 py-1 rounded-md bg-[#201f20] border border-[#353436] text-xs font-mono text-white"
                      >
                        {staged.validation.htmlCandidates.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {staged.validation.errors.length > 0 && (
                    <div className="space-y-1 text-[11px] font-mono text-rose-300">
                      {staged.validation.errors.map((err, i) => (
                        <div key={i}>• {err}</div>
                      ))}
                    </div>
                  )}

                  {staged.validation.warnings.length > 0 && (
                    <div className="space-y-1 text-[11px] font-mono text-amber-300">
                      {staged.validation.warnings.map((w, i) => (
                        <div key={i}>• {w}</div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Storage Provider & Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-mono text-[#A1A1AA]">
                  Storage Target
                </label>
                <select
                  value={storageProvider}
                  onChange={(e) =>
                    setStorageProvider(e.target.value as SpatialStorageProviderId)
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#131314] border border-[#353436] text-xs font-mono text-white focus:outline-none focus:border-[#63D7E8]"
                >
                  <option value="local">Hosting Server (Instant Local)</option>
                  <option value="google_drive">Google Drive (Shared Fleet)</option>
                  <option
                    value="supabase"
                    disabled={storageHealth ? !storageHealth.supabase.configured : true}
                  >
                    Supabase Storage
                    {!storageHealth?.supabase.configured ? ' (Awaiting Env Keys)' : ''}
                  </option>
                  <option
                    value="s3_r2"
                    disabled={storageHealth ? !storageHealth.s3_r2.configured : true}
                  >
                    Cloudflare R2 / S3 CDN
                    {!storageHealth?.s3_r2.configured ? ' (Awaiting Env Keys)' : ''}
                  </option>
                  <option
                    value="dual"
                    disabled={storageHealth ? !storageHealth.dual.configured : true}
                  >
                    Dual Sync (Supabase + R2)
                    {!storageHealth?.dual.configured ? ' (Awaiting Env Keys)' : ''}
                  </option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-mono text-[#A1A1AA]">
                  Release Notes (Optional)
                </label>
                <input
                  type="text"
                  value={releaseNotes}
                  onChange={(e) => setReleaseNotes(e.target.value)}
                  placeholder="e.g. Q4 lighting bake + Gaussian splat models"
                  className="w-full px-3 py-2 rounded-md bg-[#131314] border border-[#353436] text-xs font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#63D7E8]"
                />
              </div>
            </div>

            {/* Google Drive (Shared Fleet) Source Picker */}
            {isGoogleDriveMode && (
              <div className="rounded-md border border-[#63D7E8]/45 bg-[#131314] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Cloud className="w-4 h-4 text-[#63D7E8]" />
                    <span className="text-xs font-mono font-bold text-white">
                      Google Drive (Shared Fleet) Import
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleUseSharedFleetLink}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#63D7E8]/12 border border-[#63D7E8]/55 hover:bg-[#63D7E8]/22 hover:border-[#63D7E8] text-[#dbfcff] text-[11px] font-mono font-semibold transition-colors cursor-pointer"
                      title="Pre-fill the public Shared Fleet Google Drive folder link and activate all 5 XR services"
                    >
                      <Link2 className="w-3.5 h-3.5 text-[#63D7E8]" />
                      Use Shared Fleet Link
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDriveBrowser?.(normalizedDriveId || undefined)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#63D7E8] hover:bg-[#dbfcff] text-[#131314] text-[11px] font-mono font-bold cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Browse Shared Drive Files
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDriveConfig?.()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-[11px] font-mono text-[#dbfcff] cursor-pointer"
                    >
                      <Settings2 className="w-3 h-3" />
                      Configure Drive
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="spatial-bundle-drive-id"
                    className="block text-[10px] font-mono uppercase tracking-wider text-[#A1A1AA]"
                  >
                    Shared Folder / File URL or ID
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="spatial-bundle-drive-id"
                      type="text"
                      value={driveSourceInput}
                      onChange={(e) => {
                        setDriveSourceInput(e.target.value);
                        if (phase === 'error') {
                          setPhase('idle');
                          setFeedback('');
                        }
                      }}
                      placeholder={DEFAULT_SHARED_FLEET_DRIVE_URL}
                      className="flex-1 px-3 py-2 rounded-md bg-[#201f20] border border-[#353436] text-xs font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#63D7E8]"
                    />
                    {driveSourceInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setDriveSourceInput('');
                          onClearSelectedDriveItem?.();
                          if (phase === 'error') {
                            setPhase('idle');
                            setFeedback('');
                          }
                        }}
                        className="p-2 rounded-md bg-[#201f20] border border-[#353436] text-[#A1A1AA] hover:text-white cursor-pointer"
                        title="Clear Drive source"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {normalizedDriveId && normalizedDriveId !== driveSourceInput.trim() && (
                    <div className="text-[10px] font-mono text-[#63D7E8]">
                      Extracted Drive ID: <span className="text-[#dbfcff]">{normalizedDriveId}</span>
                    </div>
                  )}
                </div>

                {selectedDriveItem && (
                  <div className="px-3 py-2 rounded-md bg-[#201f20] border border-[#353436] text-[11px] font-mono text-[#dbfcff] flex flex-wrap items-center justify-between gap-2">
                    <span className="truncate">
                      Selected: <strong className="text-white">{selectedDriveItem.name}</strong>{' '}
                      <span className="text-[#71717A]">
                        ({selectedDriveItem.isFolder ? 'Folder' : formatBytes(selectedDriveItem.sizeBytes)})
                      </span>
                    </span>
                    <span className="text-[10px] text-[#63D7E8]">ID: {selectedDriveItem.id}</span>
                  </div>
                )}

                <p className="text-[10px] font-mono text-[#71717A]">
                  Paste any link-shared (<strong className="text-[#e5e2e3]">Anyone with the link</strong>) Google Drive folder or `.zip` ID — or sign in via Configure Drive for private Shared Drives — then click <strong className="text-[#e5e2e3]">Save &amp; Activate Bundle Services</strong>.
                </p>
              </div>
            )}

            {uploadProgress && phase === 'uploading' && (
              <div className="rounded-md border border-[#63D7E8]/40 bg-[#131314] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="text-[#dbfcff] font-semibold">
                    Batch {uploadProgress.batchIndex} / {uploadProgress.totalBatches} ·{' '}
                    {uploadProgress.uploadedFiles} / {uploadProgress.totalFiles} files
                  </span>
                  <span className="text-[#63D7E8] tabular-nums font-bold">
                    {uploadProgress.percent}% ({formatBytes(uploadProgress.uploadedBytes)} /{' '}
                    {formatBytes(uploadProgress.totalBytes)})
                  </span>
                </div>
                <div className="w-full h-2 rounded-md bg-[#201f20] border border-[#353436] overflow-hidden">
                  <div
                    className="h-full bg-[#63D7E8] transition-all duration-200"
                    style={{ width: `${Math.max(2, uploadProgress.percent)}%` }}
                  />
                </div>
              </div>
            )}

            {feedback && (
              <div
                className={`px-3.5 py-2.5 rounded-md border text-xs font-mono flex items-center gap-2 ${
                  phase === 'error'
                    ? 'bg-rose-950/30 border-rose-500/40 text-rose-300'
                    : 'bg-[#131314] border-[#353436] text-[#dbfcff]'
                }`}
              >
                {phase === 'uploading' || phase === 'inspecting' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : phase === 'error' ? (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                )}
                <span className="break-words">{feedback}</span>
              </div>
            )}

            {/* Primary Action Button */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-[11px] font-mono text-[#71717A]">
                Unticked services will be set to Inactive on this project.
              </span>
              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#63D7E8] hover:bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {phase === 'uploading' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Layers className="w-4 h-4" />
                )}
                {phase === 'uploading' && uploadProgress
                  ? `Uploading batch ${uploadProgress.batchIndex} of ${uploadProgress.totalBatches} (${uploadProgress.uploadedFiles}/${uploadProgress.totalFiles})...`
                  : 'Save & Activate Bundle Services'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* RIGHT COLUMN: ACTIVE BUNDLE & VERSION HISTORY LEDGER */}
      <div className="xl:col-span-5 space-y-6">
        {/* Active Spatial Bundle Card */}
        <div className="rounded-lg border border-[#353436] bg-[#201f20] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#353436] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#63D7E8]" />
              <h3 className="text-sm font-display font-bold text-white">
                Active Spatial Bundle
              </h3>
            </div>
            {activeBundle ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPrunerVersion(activeBundle.version)}
                  title="Inspect manifest, toggle nodes & prune bloat"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#131314] border border-[#353436] hover:border-[#63D7E8] text-[11px] font-mono text-[#dbfcff] cursor-pointer"
                >
                  <Settings2 className="w-3 h-3 text-[#63D7E8]" />
                  Manifest
                </button>
                <span className="px-2 py-0.5 rounded-md bg-[#131314] border border-[#63D7E8]/60 text-[11px] font-mono font-bold text-[#dbfcff]">
                  LIVE · v{activeBundle.version}
                </span>
              </div>
            ) : (
              <span className="px-2 py-0.5 rounded-md bg-[#131314] border border-[#353436] text-[11px] font-mono text-[#71717A]">
                Not Configured
              </span>
            )}
          </div>

          {activeBundle ? (
            <div className="p-5 space-y-4">
              <div>
                <div className="text-base font-display font-bold text-white">
                  {activeBundle.bundleName}
                </div>
                <div className="text-[11px] font-mono text-[#A1A1AA] mt-1 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    {activeBundle.fileCount} files · {formatBytes(activeBundle.totalBytes)} ·{' '}
                    {formatDateTime(activeBundle.activatedAt)}
                  </span>
                  {(activeBundle.storageProvider === 'google_drive' || activeBundle.driveFileId) && (
                    <span className="px-1.5 py-0.5 rounded-md bg-[#131314] border border-[#63D7E8]/50 text-[10px] text-[#63D7E8]">
                      Google Drive{activeBundle.driveFileId ? ` · ${activeBundle.driveFileId.slice(0, 10)}` : ''}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {activeBundle.enabledServices.map((key) => (
                  <span
                    key={key}
                    className="px-2 py-1 rounded-md bg-[#131314] border border-[#63D7E8]/50 text-[11px] font-mono text-[#dbfcff]"
                  >
                    {SPATIAL_BUNDLE_SERVICES[key].shortLabel}
                  </span>
                ))}
              </div>

              <div className="rounded-md bg-[#131314] border border-[#353436] p-3 space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                  Hosted Bundle Entry URL
                </div>
                <div className="text-xs font-mono text-[#e5e2e3] break-all">
                  {activeBundle.bundleReleaseUrl}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={activeBundle.bundleReleaseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#63D7E8] text-[#131314] text-[11px] font-mono font-bold hover:bg-[#dbfcff]"
                  >
                    Launch Bundle HTML
                    <ArrowUpRight className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onCopyUrl(activeBundle.bundleReleaseUrl)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-[11px] font-mono text-[#e5e2e3] cursor-pointer"
                  >
                    {copiedUrl === activeBundle.bundleReleaseUrl ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    Copy URL
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenQr(
                        `${project.title} — ${activeBundle.bundleName}`,
                        activeBundle.bundleReleaseUrl
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-[11px] font-mono text-[#e5e2e3] cursor-pointer"
                  >
                    <QrCode className="w-3 h-3 text-[#63D7E8]" />
                    QR
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center space-y-2">
              <Package className="w-6 h-6 text-[#71717A] mx-auto" />
              <p className="text-xs font-mono text-[#A1A1AA]">
                No Spatial Bundle activated for {project.title} yet. Configure a bundle on the left to bind all ticked services in one upload.
              </p>
            </div>
          )}
        </div>

        {/* Public URL & Editor Settings + Published Pano2VR Service Products */}
        <div className="rounded-lg border border-[#353436] bg-[#201f20] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#353436] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#63D7E8]" />
              <h3 className="text-sm font-display font-bold text-white">
                Public URL &amp; Editor Settings
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-[#131314] border border-[#353436] text-[10px] font-mono uppercase text-[#dbfcff]">
              {editorVisibility.replace('_', ' ')}
            </span>
          </div>

          <form onSubmit={handleSavePublicUrlSettings} className="p-5 space-y-3.5 text-xs font-mono">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] uppercase tracking-wider text-[#A1A1AA] block">
                  Public Canonical Slug
                </label>
                <input
                  type="text"
                  value={editorSlug}
                  onChange={(e) => setEditorSlug(e.target.value)}
                  placeholder="azure-sky-villa"
                  className="w-full px-3 py-2 rounded-md bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#63D7E8]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] uppercase tracking-wider text-[#A1A1AA] block">
                  Visibility Mode
                </label>
                <select
                  value={editorVisibility}
                  onChange={(e) =>
                    setEditorVisibility(e.target.value as 'public' | 'client_only' | 'private')
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#63D7E8]"
                >
                  <option value="public">Public (Published on Website)</option>
                  <option value="client_only">Client Only (Access Code)</option>
                  <option value="private">Private (Admin Only)</option>
                </select>
              </div>
            </div>

            {editorVisibility === 'client_only' && (
              <div className="space-y-1">
                <label className="text-[10px] uppercase tracking-wider text-[#A1A1AA] block">
                  Client Access Code
                </label>
                <input
                  type="text"
                  value={editorAccessCode}
                  onChange={(e) => setEditorAccessCode(e.target.value)}
                  placeholder="e.g. VIZTR-2026"
                  className="w-full px-3 py-2 rounded-md bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#63D7E8]"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-wider text-[#A1A1AA] block">
                Hosted Bundle Entry URL
              </label>
              <input
                type="text"
                value={editorEntryUrl}
                onChange={(e) => setEditorEntryUrl(e.target.value)}
                placeholder="/hosted-spatial/azure-sky-villa/spatial_bundle/v1/index.html"
                className="w-full px-3 py-2 rounded-md bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#63D7E8]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingUrlSettings}
                className="px-3.5 py-2 rounded-md bg-[#63D7E8] hover:bg-[#dbfcff] text-[#131314] font-bold text-[11px] cursor-pointer disabled:opacity-50"
              >
                {savingUrlSettings ? 'Saving...' : 'Save Public URL Settings'}
              </button>
            </div>
          </form>

          {/* Published Pano2VR Service Products Matrix */}
          <div className="border-t border-[#353436] px-5 py-4 space-y-2.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#A1A1AA]">
              Published Pano2VR Service Products ({SPATIAL_BUNDLE_SERVICE_ORDER.length})
            </div>
            <div className="space-y-2">
              {SPATIAL_BUNDLE_SERVICE_ORDER.map((key) => {
                const def = SPATIAL_BUNDLE_SERVICES[key];
                const isLive = Boolean(
                  activeBundle?.enabledServices.includes(key) ||
                    project.tracks[
                      key === 'webxr' ? 'webxr_3d' : key === 'webar' ? 'tabletop_ar' : key
                    ]?.enabled
                );
                const launchPath = `/api/spatial/launch/${encodeURIComponent(
                  editorSlug.trim() || project.slug
                )}?service=${key}`;
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-[#131314] border border-[#353436] text-[11px] font-mono"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-white font-bold truncate">{def.shortLabel}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] uppercase ${
                            isLive
                              ? 'bg-emerald-950/70 border border-emerald-700/60 text-emerald-300'
                              : 'bg-[#201f20] border border-[#353436] text-[#71717A]'
                          }`}
                        >
                          {isLive ? 'LIVE' : 'Inactive'}
                        </span>
                      </div>
                      <div className="text-[10px] text-[#71717A] truncate">{launchPath}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={launchPath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1 rounded bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-[#dbfcff] inline-flex items-center gap-1"
                      >
                        <span>Open</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onCopyUrl(launchPath)}
                        className="px-2 py-1 rounded bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-[#e5e2e3] cursor-pointer"
                      >
                        {copiedUrl === launchPath ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bundle Version History Ledger */}
        <div className="rounded-lg border border-[#353436] bg-[#201f20] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#353436] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#dbfcff]" />
              <h3 className="text-sm font-display font-bold text-white">
                Bundle Version History Ledger
              </h3>
            </div>
            <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
              {bundleHistory.length} release(s)
            </span>
          </div>

          {bundleHistory.length === 0 ? (
            <div className="p-6 text-xs font-mono text-[#71717A]">
              Uploaded Spatial Bundles will be tracked here with Bundle Name, active service tags, and direct launch URLs.
            </div>
          ) : (
            <div className="divide-y divide-[#353436] max-h-[420px] overflow-y-auto">
              {bundleHistory.map((item) => {
                const isActive = activeBundle?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`p-4 space-y-2 ${isActive ? 'bg-[#131314]/70' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono font-bold text-white tabular-nums">
                            v{item.version}
                          </span>
                          <span className="text-xs font-display font-semibold text-[#dbfcff] truncate">
                            {item.bundleName}
                          </span>
                          {isActive && (
                            <span className="px-1.5 py-0.5 rounded-md bg-[#63D7E8]/15 border border-[#63D7E8]/50 text-[10px] font-mono font-bold text-[#63D7E8]">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-[#A1A1AA] mt-1">
                          {item.enabledServices
                            .map((k) => SPATIAL_BUNDLE_SERVICES[k].shortLabel)
                            .join(' · ')}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPrunerVersion(item.version)}
                          title="Inspect manifest & prune bloat"
                          className="p-1.5 rounded-md bg-[#131314] border border-[#353436] hover:border-[#63D7E8] text-[#A1A1AA] hover:text-[#63D7E8] cursor-pointer"
                        >
                          <Settings2 className="w-3 h-3" />
                        </button>
                        <a
                          href={item.bundleReleaseUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#131314] border border-[#353436] hover:border-[#63D7E8] text-[10px] font-mono text-[#dbfcff]"
                        >
                          Open
                          <ArrowUpRight className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                    <div className="text-[10px] font-mono text-[#71717A] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>{item.fileCount} files</span>
                      <span>·</span>
                      <span>{formatBytes(item.totalBytes)}</span>
                      {(item.storageProvider === 'google_drive' || item.driveFileId) && (
                        <>
                          <span>·</span>
                          <span className="text-[#63D7E8]">
                            Google Drive{item.driveFileId ? ` (${item.driveFileId.slice(0, 10)})` : ''}
                          </span>
                        </>
                      )}
                      <span>·</span>
                      <span>SHA {item.checksumSha256.slice(0, 8)}</span>
                      <span>·</span>
                      <span>{formatDateTime(item.activatedAt)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <AssetPrunerModal
        open={prunerVersion !== null}
        projectId={project.id}
        version={prunerVersion ?? undefined}
        onClose={() => setPrunerVersion(null)}
        onUpdated={() => {
          void fetch(`/api/spatial/projects/${encodeURIComponent(project.id)}`)
            .then((r) => r.json())
            .then((j) => {
              if (j?.success && j.data) onBundleActivated(j.data);
            })
            .catch(() => {});
        }}
        onNotify={(msg, tone) => onNotify(msg, tone === 'error' ? 'error' : 'success')}
      />
    </div>
  );
}
