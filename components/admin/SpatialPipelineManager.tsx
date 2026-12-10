'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import QRCode from 'qrcode';
import {
  AlertCircle,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Box,
  Check,
  CheckCircle2,
  Cloud,
  Compass,
  Copy,
  Database,
  FileArchive,
  FileCode2,
  FolderOpen,
  FolderUp,
  Globe,
  HardDrive,
  Headset,
  History,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Package,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  SPATIAL_BUNDLE_SERVICES,
  SPATIAL_SERVICE_CATALOG,
  SPATIAL_SERVICE_ORDER,
  type SpatialProjectRecord,
  type SpatialRelease,
  type SpatialServiceType,
  type TrackVisibility,
} from '@/lib/spatial/types';
import { validateServiceBundle, type BundleValidationResult } from '@/lib/spatial/pano-xml';
import { spatialFetchJson } from '@/lib/spatial/safe-fetch';
import {
  getCachedAccessToken,
  googleSignIn,
  initAuth,
  logout as firebaseLogout,
} from '@/lib/firebase';
import type { GoogleDriveItem } from '@/lib/spatial/google-drive';
import type { SpatialStorageProviderId, StorageProviderHealth } from '@/lib/storage/dual-storage';
import SpatialBundlePanel from '@/components/admin/SpatialBundlePanel';
import {
  GoogleDriveBrowserModal,
  GoogleDriveConnectionModal,
  type GoogleDriveClientSession,
} from '@/components/admin/GoogleDriveStorageModal';

type WorkspaceTab = 'overview' | 'spatial_bundle' | SpatialServiceType;

interface StagedUploadBundle {
  mode: 'zip' | 'files';
  zipFile?: File;
  files: Array<{ file: File; relativePath: string }>;
  panoXmlContent?: string | null;
  validation: BundleValidationResult;
  selectedEntryFile: string;
}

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
    // readEntries may return batches of 100 entries until empty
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

const SERVICE_ICONS: Record<SpatialServiceType, React.ComponentType<{ className?: string }>> = {
  virtual_tour: Compass,
  virtual_reality: Headset,
  webxr_3d: Box,
  vizsplat: Sparkles,
  tabletop_ar: Smartphone,
};

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatProviderLabel(id: SpatialStorageProviderId): string {
  switch (id) {
    case 'supabase':
      return 'Supabase Storage';
    case 's3_r2':
      return 'S3 / R2 CDN';
    case 'dual':
      return 'Dual Sync (Supabase + R2)';
    case 'google_drive':
      return 'Google Drive (Shared Fleet)';
    case 'local':
      return 'Hosting Server';
  }
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function SpatialPipelineManager({
  onToast,
}: {
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [projects, setProjects] = useState<SpatialProjectRecord[]>([]);
  const [storageHealth, setStorageHealth] = useState<StorageProviderHealth | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('virtual_tour');
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Create project modal
  const [showNewProject, setShowNewProject] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [newClientCompany, setNewClientCompany] = useState('');
  const [newStorageDefault, setNewStorageDefault] = useState<SpatialStorageProviderId>('local');
  const [creatingProject, setCreatingProject] = useState(false);

  // Delivery Guide toggle
  const [showGuide, setShowGuide] = useState(false);

  // Google Drive (Shared Fleet) connection & picker state (OAuth access token strictly in memory)
  const [showDriveConfigModal, setShowDriveConfigModal] = useState(false);
  const [showDriveBrowserModal, setShowDriveBrowserModal] = useState(false);
  const [driveBrowserFolderOverride, setDriveBrowserFolderOverride] = useState<string | undefined>(
    undefined
  );
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(() =>
    getCachedAccessToken()
  );
  const [driveUserEmail, setDriveUserEmail] = useState<string | null>(null);
  const [driveUserName, setDriveUserName] = useState<string | null>(null);
  const [driveSharedFolderId, setDriveSharedFolderId] = useState<string>('');
  const [driveSigningIn, setDriveSigningIn] = useState(false);
  const [selectedDriveItem, setSelectedDriveItem] = useState<GoogleDriveItem | null>(null);

  // Milestone tagging state
  const [milestoneLabel, setMilestoneLabel] = useState('');
  const [savingMilestone, setSavingMilestone] = useState(false);

  // Track visibility & access code governance state
  const [accessCodeDraft, setAccessCodeDraft] = useState('');
  const [savingVisibility, setSavingVisibility] = useState(false);

  // QR Code modal state
  const [qrModal, setQrModal] = useState<{ title: string; url: string; dataUrl: string } | null>(null);

  // Upload & 3-phase pre-flight state
  const [staged, setStaged] = useState<StagedUploadBundle | null>(null);
  const [uploadProvider, setUploadProvider] = useState<SpatialStorageProviderId>('local');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [autoPromote, setAutoPromote] = useState(false);
  const [uploadPhase, setUploadPhase] = useState<
    'idle' | 'inspecting' | 'uploading' | 'verifying' | 'error'
  >('idle');
  const [uploadProgressPct, setUploadProgressPct] = useState<number>(0);
  const [uploadFeedback, setUploadFeedback] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Release actions & inspector
  const [busyReleaseId, setBusyReleaseId] = useState<string | null>(null);
  const [confirmSwitch, setConfirmSwitch] = useState<{
    release: SpatialRelease;
    mode: 'promote' | 'rollback';
  } | null>(null);
  const [inspectedRelease, setInspectedRelease] = useState<SpatialRelease | null>(null);
  const [healthResult, setHealthResult] = useState<{
    checking: boolean;
    reachable?: boolean;
    detail?: string;
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const zipInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);
  const setFolderInputRef = useCallback((el: HTMLInputElement | null) => {
    folderInputRef.current = el;
    if (el) {
      el.setAttribute('webkitdirectory', '');
      el.setAttribute('directory', '');
    }
  }, []);

  const notify = useCallback(
    (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
      onToast?.(msg, type);
    },
    [onToast]
  );

  // Initial deep-link sync from URL query parameters (?project=...&track=...)
  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const parsed = await spatialFetchJson<{
        success?: boolean;
        projects?: SpatialProjectRecord[];
        storage?: StorageProviderHealth;
        error?: string;
      }>('/api/spatial/projects', () => ({ method: 'GET' }));
      if (!parsed.ok || !parsed.data?.success) {
        throw new Error(parsed.errorMessage || parsed.data?.error || 'Unable to load spatial projects.');
      }
      const data = parsed.data;
      const list: SpatialProjectRecord[] = Array.isArray(data.projects) ? data.projects : [];
      setProjects(list);
      setStorageHealth(data.storage || null);
      if (data.storage?.google_drive?.sharedFolderId) {
        setDriveSharedFolderId(data.storage.google_drive.sharedFolderId);
      }
      if (data.storage?.recommendedProvider) {
        setUploadProvider(data.storage.recommendedProvider);
        setNewStorageDefault(data.storage.recommendedProvider);
      }

      // Check URL params for deep-linked project & track
      let urlProject = '';
      let urlTrack = '';
      if (typeof window !== 'undefined') {
        const sp = new URLSearchParams(window.location.search);
        urlProject = sp.get('project') || '';
        urlTrack = sp.get('track') || '';
      }

      if (
        urlTrack === 'overview' ||
        urlTrack === 'spatial_bundle' ||
        (SPATIAL_SERVICE_ORDER as string[]).includes(urlTrack)
      ) {
        setActiveTab(urlTrack as WorkspaceTab);
      }

      setSelectedProjectId((prev) => {
        if (urlProject) {
          const matched = list.find((p) => p.id === urlProject || p.slug === urlProject);
          if (matched) return matched.id;
        }
        if (prev && list.some((p) => p.id === prev)) return prev;
        return list[0]?.id || '';
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  // Sync in-memory Google Workspace OAuth session via existing Firebase Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setDriveAccessToken(token);
        setDriveUserEmail(user.email || null);
        setDriveUserName(user.displayName || null);
      },
      () => {
        setDriveAccessToken(null);
        setDriveUserEmail(null);
        setDriveUserName(null);
      }
    );
    return unsubscribe;
  }, []);

  const handleGoogleDriveSignIn = useCallback(async () => {
    setDriveSigningIn(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setDriveAccessToken(result.accessToken);
        setDriveUserEmail(result.user.email || null);
        setDriveUserName(result.user.displayName || null);
        notify(`Connected Google Drive as ${result.user.email || result.user.displayName || 'Google Workspace'}.`, 'success');
      }
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Google Workspace sign-in was cancelled or failed.',
        'error'
      );
    } finally {
      setDriveSigningIn(false);
    }
  }, [notify]);

  const handleGoogleDriveSignOut = useCallback(async () => {
    await firebaseLogout();
    setDriveAccessToken(null);
    setDriveUserEmail(null);
    setDriveUserName(null);
    notify('Disconnected Google Workspace session.', 'info');
  }, [notify]);

  const driveSession: GoogleDriveClientSession = useMemo(
    () => ({
      accessToken: driveAccessToken,
      userEmail: driveUserEmail,
      userName: driveUserName,
      serviceAccountConfigured: Boolean(storageHealth?.google_drive?.serviceAccountConfigured),
      sharedFolderId: driveSharedFolderId || storageHealth?.google_drive?.sharedFolderId || '',
    }),
    [
      driveAccessToken,
      driveUserEmail,
      driveUserName,
      storageHealth?.google_drive?.serviceAccountConfigured,
      storageHealth?.google_drive?.sharedFolderId,
      driveSharedFolderId,
    ]
  );

  const isDriveReady = Boolean(
    driveSession.accessToken || driveSession.serviceAccountConfigured
  );

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || projects[0] || null,
    [projects, selectedProjectId]
  );

  // Keep URL query parameters synchronized with active project & service track
  useEffect(() => {
    if (typeof window === 'undefined' || !selectedProject) return;
    const url = new URL(window.location.href);
    url.searchParams.set('section', 'spatial-pipeline');
    url.searchParams.set('project', selectedProject.slug);
    url.searchParams.set('track', activeTab);
    window.history.replaceState({}, '', url.toString());
  }, [selectedProject, activeTab]);

  // Reset transient panels when switching project or service track
  useEffect(() => {
    setStaged(null);
    setUploadPhase('idle');
    setUploadProgressPct(0);
    setUploadFeedback('');
    setConfirmSwitch(null);
    setInspectedRelease(null);
    setHealthResult(null);
  }, [selectedProjectId, activeTab]);

  const activeService: SpatialServiceType | null =
    activeTab === 'overview' || activeTab === 'spatial_bundle' ? null : activeTab;
  const activeTrack =
    selectedProject && activeService ? selectedProject.tracks[activeService] : null;
  const activeSpec = activeService ? SPATIAL_SERVICE_CATALOG[activeService] : null;

  useEffect(() => {
    setAccessCodeDraft(activeTrack?.accessCode || '');
  }, [activeTrack?.accessCode, activeService, selectedProjectId]);

  const upsertProjectInState = useCallback((updated: SpatialProjectRecord) => {
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === updated.id);
      if (!exists) return [updated, ...prev];
      return prev.map((p) => (p.id === updated.id ? updated : p));
    });
  }, []);

  const resolveAbsoluteUrl = (relativePath: string) => {
    if (typeof window !== 'undefined' && relativePath.startsWith('/')) {
      return `${window.location.origin}${relativePath}`;
    }
    return relativePath;
  };

  const handleCopyUrl = useCallback(
    async (relativePath: string) => {
      try {
        const fullUrl = resolveAbsoluteUrl(relativePath);
        await navigator.clipboard.writeText(fullUrl);
        setCopiedUrl(relativePath);
        notify(`Copied direct URL: ${fullUrl}`, 'success');
        setTimeout(() => setCopiedUrl((cur) => (cur === relativePath ? null : cur)), 1800);
      } catch {
        notify('Unable to copy URL to clipboard.', 'error');
      }
    },
    [notify]
  );

  const handleOpenQr = useCallback(
    async (title: string, relativePath: string) => {
      try {
        const fullUrl = resolveAbsoluteUrl(relativePath);
        const dataUrl = await QRCode.toDataURL(fullUrl, { width: 256, margin: 2 });
        setQrModal({ title, url: fullUrl, dataUrl });
      } catch {
        notify('Unable to generate QR code.', 'error');
      }
    },
    [notify]
  );

  // =====================================================================
  // PRE-FLIGHT BUNDLE INSPECTION (.ZIP OR FOLDER/FILES)
  // =====================================================================

  const inspectZipArchive = useCallback(
    async (file: File, serviceType: SpatialServiceType) => {
      setUploadPhase('inspecting');
      setUploadProgressPct(20);
      setUploadFeedback(`Phase 1/3 · Inspecting ${file.name} and parsing pano.xml…`);
      try {
        const archive = await JSZip.loadAsync(file);
        const rawEntries: Array<{ relativePath: string; sizeBytes: number }> = [];
        let panoXml: string | null = null;

        for (const entry of Object.values(archive.files)) {
          if (entry.dir) continue;
          const uncompressed =
            (entry as unknown as { _data?: { uncompressedSize?: number } })._data
              ?.uncompressedSize ?? 0;
          rawEntries.push({ relativePath: entry.name, sizeBytes: uncompressed });
          if (serviceType === 'virtual_tour') {
            const lower = entry.name.replace(/\\/g, '/').toLowerCase();
            if (lower === 'pano.xml' || lower.endsWith('/pano.xml')) {
              panoXml = await entry.async('text');
            }
          }
        }

        const validation = validateServiceBundle(serviceType, rawEntries, panoXml);
        setStaged({
          mode: 'zip',
          zipFile: file,
          files: [],
          validation,
          selectedEntryFile: validation.entryFile || 'index.html',
        });

        if (!validation.valid) {
          setUploadPhase('error');
          setUploadProgressPct(0);
          setUploadFeedback(validation.errors[0] || 'Archive failed validation.');
        } else {
          setUploadPhase('idle');
          setUploadProgressPct(0);
          setUploadFeedback('');
        }
      } catch (err) {
        setUploadPhase('error');
        setUploadProgressPct(0);
        setUploadFeedback(err instanceof Error ? err.message : 'Unable to read .zip archive.');
      }
    },
    []
  );

  const inspectMappedFiles = useCallback(
    async (
      mapped: Array<{ file: File; relativePath: string }>,
      serviceType: SpatialServiceType
    ) => {
      if (mapped.length === 0) return;

      if (mapped.length === 1 && mapped[0].file.name.toLowerCase().endsWith('.zip')) {
        await inspectZipArchive(mapped[0].file, serviceType);
        return;
      }

      setUploadPhase('inspecting');
      setUploadProgressPct(20);
      setUploadFeedback(`Phase 1/3 · Inspecting ${mapped.length} selected file(s)…`);
      try {
        let panoXml: string | null = null;
        if (serviceType === 'virtual_tour') {
          const xmlItem = mapped.find((m) => {
            const lower = m.relativePath.replace(/\\/g, '/').toLowerCase();
            return lower === 'pano.xml' || lower.endsWith('/pano.xml');
          });
          if (xmlItem) {
            panoXml = await xmlItem.file.text();
          }
        }

        const validation = validateServiceBundle(
          serviceType,
          mapped.map((m) => ({ relativePath: m.relativePath, sizeBytes: m.file.size })),
          panoXml
        );

        setStaged({
          mode: 'files',
          files: mapped,
          panoXmlContent: panoXml,
          validation,
          selectedEntryFile: validation.entryFile || '',
        });

        if (!validation.valid) {
          setUploadPhase('error');
          setUploadProgressPct(0);
          setUploadFeedback(validation.errors[0] || 'Selected files failed validation.');
        } else {
          setUploadPhase('idle');
          setUploadProgressPct(0);
          setUploadFeedback('');
        }
      } catch (err) {
        setUploadPhase('error');
        setUploadProgressPct(0);
        setUploadFeedback(err instanceof Error ? err.message : 'Unable to inspect files.');
      }
    },
    [inspectZipArchive]
  );

  const inspectPickedFiles = useCallback(
    async (fileList: FileList | File[], serviceType: SpatialServiceType) => {
      const list = Array.from(fileList);
      if (list.length === 0) return;
      const mapped = list.map((file) => {
        const rel =
          ((file as unknown as { webkitRelativePath?: string }).webkitRelativePath) || file.name;
        return { file, relativePath: rel };
      });
      await inspectMappedFiles(mapped, serviceType);
    },
    [inspectMappedFiles]
  );

  const handleDropDataTransfer = useCallback(
    async (dt: DataTransfer, serviceType: SpatialServiceType) => {
      const items = Array.from(dt.items || []);
      const webkitEntries = items
        .map((it) =>
          (it as unknown as { webkitGetAsEntry?: () => WebkitFileEntry | null }).webkitGetAsEntry?.()
        )
        .filter((e): e is WebkitFileEntry => Boolean(e));

      if (webkitEntries.some((e) => e.isDirectory)) {
        setUploadPhase('inspecting');
        setUploadProgressPct(12);
        setUploadFeedback('Phase 1/3 · Walking dropped folder tree…');
        try {
          const walked: Array<{ file: File; relativePath: string }> = [];
          for (const entry of webkitEntries) {
            const nested = await readDirectoryEntryRecursive(entry);
            walked.push(...nested);
          }
          await inspectMappedFiles(walked, serviceType);
          return;
        } catch {
          // Fall back to DataTransfer.files
        }
      }

      if (dt.files?.length) {
        await inspectPickedFiles(dt.files, serviceType);
      }
    },
    [inspectMappedFiles, inspectPickedFiles]
  );

  const handleUploadSubmit = async () => {
    if (!selectedProject || !activeService || !staged?.validation.valid) return;
    const controller = new AbortController();
    abortRef.current = controller;

    setUploadPhase('uploading');
    setUploadProgressPct(45);
    setUploadFeedback(
      `Phase 2/3 · Uploading ${staged.validation.entries.length} file(s) to ${formatProviderLabel(uploadProvider)}…`
    );

    try {
      // Direct browser-to-cloud batched presigned PUT path for folder/file uploads targeting Supabase or S3/R2
      if (
        staged.mode === 'files' &&
        (uploadProvider === 's3_r2' || uploadProvider === 'supabase') &&
        staged.validation.entries.length > 0
      ) {
        const fileByOrig = new Map<string, File>();
        for (const f of staged.files) fileByOrig.set(f.relativePath, f.file);

        const normalizedItems = staged.validation.entries
          .map((e) => {
            const file = fileByOrig.get(e.originalPath);
            return file ? { file, relativePath: e.relativePath } : null;
          })
          .filter((x): x is { file: File; relativePath: string } => Boolean(x));

        const BATCH_SIZE = 100;
        let resolvedVersion = 0;
        let resolvedPrefix = '';
        let resolvedProvider: SpatialStorageProviderId = uploadProvider;
        let entryPublicUrl = '';
        let useMultipartFallback = false;
        let uploadedCount = 0;

        for (let offset = 0; offset < normalizedItems.length; offset += BATCH_SIZE) {
          const slice = normalizedItems.slice(offset, offset + BATCH_SIZE);
          const preRes = await fetch(
            `/api/spatial/projects/${encodeURIComponent(selectedProject.id)}/presign`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: controller.signal,
              body: JSON.stringify({
                serviceType: activeService,
                storageProvider: uploadProvider,
                version: resolvedVersion || undefined,
                files: slice.map((s) => ({
                  relativePath: s.relativePath,
                  contentType: s.file.type || undefined,
                })),
              }),
            }
          );
          const preJson = await preRes.json();
          if (!preRes.ok || !preJson?.success) {
            throw new Error(preJson?.error || 'Unable to generate presigned upload URLs.');
          }
          if (preJson.mode !== 'direct_presigned' || !Array.isArray(preJson.targets) || preJson.targets.length === 0) {
            useMultipartFallback = true;
            break;
          }

          resolvedVersion = preJson.version;
          resolvedPrefix = preJson.storagePrefix;
          const fileByRel = new Map(slice.map((s) => [s.relativePath, s.file]));

          // Concurrent PUT uploads (concurrency 6) with up to 2 automatic retries per file
          const CONCURRENCY = 6;
          const queue = [...preJson.targets] as Array<{
            relativePath: string;
            provider: SpatialStorageProviderId;
            uploadUrl: string;
            publicUrl: string;
            headers?: Record<string, string>;
          }>;

          const runWorker = async () => {
            while (queue.length > 0) {
              const target = queue.shift();
              if (!target) break;
              const blob = fileByRel.get(target.relativePath);
              if (!blob) continue;

              resolvedProvider = target.provider || resolvedProvider;
              if (target.relativePath === (staged.selectedEntryFile || staged.validation.entryFile)) {
                entryPublicUrl = target.publicUrl;
              }

              let lastErr: unknown = null;
              for (let attempt = 0; attempt < 3; attempt++) {
                try {
                  const putRes = await fetch(target.uploadUrl, {
                    method: 'PUT',
                    headers: target.headers || {},
                    body: blob,
                    signal: controller.signal,
                  });
                  if (!putRes.ok) {
                    throw new Error(`HTTP ${putRes.status} uploading ${target.relativePath}`);
                  }
                  lastErr = null;
                  break;
                } catch (e) {
                  if ((e as { name?: string })?.name === 'AbortError') throw e;
                  lastErr = e;
                  if (attempt < 2) {
                    await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
                  }
                }
              }
              if (lastErr) throw lastErr;

              uploadedCount += 1;
              const pct = 25 + Math.round((uploadedCount / normalizedItems.length) * 58);
              setUploadProgressPct(pct);
              setUploadFeedback(
                `Phase 2/3 · Direct cloud upload ${uploadedCount}/${normalizedItems.length} files (${formatProviderLabel(resolvedProvider)})…`
              );
            }
          };

          await Promise.all(
            Array.from({ length: Math.min(CONCURRENCY, queue.length) }, () => runWorker())
          );
        }

        if (!useMultipartFallback && entryPublicUrl && resolvedPrefix) {
          setUploadPhase('verifying');
          setUploadProgressPct(90);
          setUploadFeedback('Phase 3/3 · Verifying hosted entry URL and committing version…');

          const finRes = await fetch(
            `/api/spatial/projects/${encodeURIComponent(selectedProject.id)}/releases/finalize`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: controller.signal,
              body: JSON.stringify({
                serviceType: activeService,
                version: resolvedVersion,
                storageProvider: resolvedProvider,
                storagePrefix: resolvedPrefix,
                entryFile: staged.selectedEntryFile || staged.validation.entryFile,
                publicEntryUrl: entryPublicUrl,
                panoXmlContent: staged.panoXmlContent || null,
                releaseNotes: releaseNotes.trim(),
                autoPromote,
                files: normalizedItems.map((i) => ({
                  relativePath: i.relativePath,
                  sizeBytes: i.file.size,
                  contentType: i.file.type || undefined,
                })),
              }),
            }
          );
          const finData = await finRes.json();
          if (!finRes.ok || !finData?.success) {
            throw new Error(finData?.error || 'Unable to finalize direct presigned upload.');
          }
          upsertProjectInState(finData.project);
          setStaged(null);
          setReleaseNotes('');
          setUploadPhase('idle');
          setUploadProgressPct(0);
          setUploadFeedback('');
          const ver = finData.release?.version;
          notify(
            autoPromote
              ? `Direct-uploaded & promoted v${ver} to live.`
              : `Direct-uploaded & staged v${ver} ready for preview.`,
            'success'
          );
          return;
        }
      }

      // Server multipart pipeline (.zip extraction, Dual Sync mirroring, or Hosting Server storage)
      const formData = new FormData();
      formData.set('serviceType', activeService);
      formData.set('storageProvider', uploadProvider);
      formData.set('releaseNotes', releaseNotes.trim());
      formData.set('autoPromote', String(autoPromote));
      if (staged.selectedEntryFile) {
        formData.set('entryFile', staged.selectedEntryFile);
      }

      if (staged.mode === 'zip' && staged.zipFile) {
        formData.set('zipFile', staged.zipFile);
      } else {
        for (const item of staged.files) {
          formData.append('files', item.file);
          formData.append('relativePaths', item.relativePath);
        }
      }

      const res = await fetch(
        `/api/spatial/projects/${encodeURIComponent(selectedProject.id)}/releases`,
        {
          method: 'POST',
          body: formData,
          signal: controller.signal,
        }
      );

      setUploadPhase('verifying');
      setUploadProgressPct(85);
      setUploadFeedback('Phase 3/3 · Verifying hosted entry URL and checksum…');

      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Release upload failed.');
      }

      upsertProjectInState(data.project);
      setStaged(null);
      setReleaseNotes('');
      setUploadPhase('idle');
      setUploadProgressPct(0);
      setUploadFeedback('');

      const ver = data.release?.version;
      const warnSuffix =
        Array.isArray(data.warnings) && data.warnings.length > 0
          ? ` (${data.warnings[0]})`
          : '';
      notify(
        autoPromote
          ? `Uploaded & promoted v${ver} to live.${warnSuffix}`
          : `Staged v${ver} ready for direct preview.${warnSuffix}`,
        'success'
      );
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        setUploadPhase('idle');
        setUploadProgressPct(0);
        setUploadFeedback('Upload canceled.');
        return;
      }
      setUploadPhase('error');
      setUploadProgressPct(0);
      const msg = err instanceof Error ? err.message : 'Upload failed.';
      setUploadFeedback(msg);
      notify(msg, 'error');
    } finally {
      abortRef.current = null;
    }
  };

  // =====================================================================
  // TRACK VISIBILITY, ACCESS CODE & MILESTONES
  // =====================================================================

  const handleSaveTrackGovernance = async (nextVisibility: TrackVisibility, nextCode?: string) => {
    if (!selectedProject || !activeService) return;
    setSavingVisibility(true);
    try {
      const res = await fetch(`/api/spatial/projects/${encodeURIComponent(selectedProject.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'updateTrack',
          serviceType: activeService,
          visibility: nextVisibility,
          accessCode: nextCode !== undefined ? nextCode : accessCodeDraft,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Unable to save visibility settings.');
      }
      upsertProjectInState(data.project);
      notify(`Updated ${activeSpec?.shortLabel} visibility to ${nextVisibility.replace('_', ' ')}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Governance update failed.', 'error');
    } finally {
      setSavingVisibility(false);
    }
  };

  const handleCreateMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !milestoneLabel.trim()) return;
    setSavingMilestone(true);
    try {
      const res = await fetch(`/api/spatial/projects/${encodeURIComponent(selectedProject.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createMilestone',
          label: milestoneLabel.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Unable to save milestone.');
      }
      upsertProjectInState(data.project);
      setMilestoneLabel('');
      notify('Tagged cross-service milestone snapshot.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Milestone creation failed.', 'error');
    } finally {
      setSavingMilestone(false);
    }
  };

  const handleDeleteMilestone = async (milestoneId: string) => {
    if (!selectedProject) return;
    try {
      const res = await fetch(`/api/spatial/projects/${encodeURIComponent(selectedProject.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'deleteMilestone', milestoneId }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        upsertProjectInState(data.project);
      }
    } catch {
      notify('Unable to remove milestone.', 'error');
    }
  };

  // =====================================================================
  // PROMOTE / ROLLBACK / DELETE / HEALTH VERIFICATION
  // =====================================================================

  const executeVersionSwitch = async (release: SpatialRelease, mode: 'promote' | 'rollback') => {
    if (!selectedProject || !activeService) return;
    setBusyReleaseId(release.id);
    setConfirmSwitch(null);
    try {
      const res = await fetch(
        `/api/spatial/projects/${encodeURIComponent(selectedProject.id)}/releases/${encodeURIComponent(release.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ serviceType: activeService, action: mode }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Unable to ${mode} v${release.version}.`);
      }
      upsertProjectInState(data.project);
      notify(
        mode === 'rollback'
          ? `Rolled back live route to v${release.version}.`
          : `Promoted v${release.version} to live.`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Version switch failed.', 'error');
    } finally {
      setBusyReleaseId(null);
    }
  };

  const handleDeleteRelease = async (release: SpatialRelease) => {
    if (!selectedProject || !activeService) return;
    setBusyReleaseId(release.id);
    try {
      const res = await fetch(
        `/api/spatial/projects/${encodeURIComponent(selectedProject.id)}/releases/${encodeURIComponent(release.id)}?serviceType=${encodeURIComponent(activeService)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Unable to delete release.');
      }
      upsertProjectInState(data.project);
      if (inspectedRelease?.id === release.id) setInspectedRelease(null);
      notify(`Deleted archived release v${release.version}.`, 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    } finally {
      setBusyReleaseId(null);
    }
  };

  const handleVerifyHealth = async (release: SpatialRelease) => {
    if (!selectedProject || !activeService) return;
    setHealthResult({ checking: true });
    try {
      const res = await fetch(
        `/api/spatial/projects/${encodeURIComponent(selectedProject.id)}/releases/${encodeURIComponent(release.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ serviceType: activeService, action: 'verifyHealth' }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Health check failed.');
      }
      setHealthResult({
        checking: false,
        reachable: Boolean(data.health?.reachable),
        detail: data.health?.detail || 'Checked',
      });
    } catch (err) {
      setHealthResult({
        checking: false,
        reachable: false,
        detail: err instanceof Error ? err.message : 'Verification error',
      });
    }
  };

  const handleUpdateEntryFile = async (release: SpatialRelease, nextEntry: string) => {
    if (!selectedProject || !activeService || nextEntry === release.entryFile) return;
    setBusyReleaseId(release.id);
    try {
      const res = await fetch(
        `/api/spatial/projects/${encodeURIComponent(selectedProject.id)}/releases/${encodeURIComponent(release.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            serviceType: activeService,
            action: 'update',
            entryFile: nextEntry,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Unable to update entry file.');
      }
      upsertProjectInState(data.project);
      setInspectedRelease(data.release);
      notify(`Updated v${release.version} entry HTML to ${nextEntry}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setBusyReleaseId(null);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreatingProject(true);
    try {
      const res = await fetch('/api/spatial/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle.trim(),
          slug: newSlug.trim() || undefined,
          clientName: newClientName.trim() || undefined,
          clientCompany: newClientCompany.trim() || undefined,
          defaultStorageProvider: newStorageDefault,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Unable to create project.');
      }
      upsertProjectInState(data.project);
      setSelectedProjectId(data.project.id);
      setShowNewProject(false);
      setNewTitle('');
      setNewSlug('');
      setNewClientName('');
      setNewClientCompany('');
      notify(`Created multi-service project "${data.project.title}".`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Project creation failed.', 'error');
    } finally {
      setCreatingProject(false);
    }
  };

  const uploadBusy =
    uploadPhase === 'inspecting' || uploadPhase === 'uploading' || uploadPhase === 'verifying';

  if (loading && projects.length === 0) {
    return (
      <div className="min-h-[420px] flex items-center justify-center border border-[#353436] bg-[#201f20] rounded-lg">
        <div className="text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#dbfcff] mx-auto" />
          <p className="text-xs font-mono text-[#A1A1AA]">
            Loading multi-service spatial delivery workspace…
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-[#e5e2e3]">
      {/* Top Command Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#353436]">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#dbfcff]">
            <Compass className="w-3.5 h-3.5" />
            <span>Zero-Iframe Direct Delivery · Multi-Service Pipeline</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight">
            Pano2VR &amp; Spatial Release Hub
          </h2>
          <p className="text-xs text-[#A1A1AA] max-w-2xl leading-relaxed">
            Upload Pano2VR exports (.zip or folder) alongside VR, WebXR 3D, VizSplat, and Tabletop AR releases inside one unified project. Live promotions switch canonical URLs atomically with direct top-level redirects.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select Spatial Project"
            value={selectedProject?.id || ''}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="min-w-[230px] px-3 py-2 rounded-lg bg-[#201f20] border border-[#353436] text-xs font-mono text-white focus:outline-none focus:border-[#dbfcff]"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} (/{p.slug})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowNewProject(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold hover:opacity-90 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Project
          </button>

          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-mono cursor-pointer transition-colors ${
              showGuide
                ? 'bg-[#dbfcff]/15 border-[#dbfcff]/40 text-[#dbfcff]'
                : 'bg-[#201f20] border-[#353436] text-[#A1A1AA] hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Pipeline Guide
          </button>

          <button
            type="button"
            onClick={loadWorkspace}
            title="Refresh projects and storage status"
            className="p-2 rounded-lg bg-[#201f20] border border-[#353436] text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Storage Infrastructure Strip */}
      {storageHealth && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg bg-[#201f20] border border-[#353436] text-[11px] font-mono">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[#A1A1AA]">
            <span className="inline-flex items-center gap-1.5 text-white font-semibold">
              <HardDrive className="w-3.5 h-3.5 text-[#dbfcff]" />
              Storage Targets
            </span>
            <span>
              Supabase:{' '}
              <strong className={storageHealth.supabase.configured ? 'text-emerald-400' : 'text-[#71717A]'}>
                {storageHealth.supabase.configured ? `Connected (${storageHealth.supabase.bucket})` : 'Awaiting Env Keys'}
              </strong>
            </span>
            <span>·</span>
            <span>
              S3 / R2 CDN:{' '}
              <strong className={storageHealth.s3_r2.configured ? 'text-emerald-400' : 'text-[#71717A]'}>
                {storageHealth.s3_r2.configured ? `Connected (${storageHealth.s3_r2.bucket})` : 'Awaiting Env Keys'}
              </strong>
            </span>
            <span>·</span>
            <span>
              Hosting Server:{' '}
              <strong className="text-[#dbfcff]">Active (/hosted-spatial)</strong>
            </span>
            <span>·</span>
            <button
              type="button"
              onClick={() => setShowDriveConfigModal(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-colors cursor-pointer ${
                isDriveReady
                  ? 'bg-[#131314] border-[#63D7E8]/60 text-[#dbfcff] hover:border-[#63D7E8]'
                  : 'bg-[#131314] border-[#353436] text-[#A1A1AA] hover:border-[#63D7E8] hover:text-white'
              }`}
              title="Configure Google Drive (Shared Fleet) storage connection"
            >
              <Cloud className="w-3 h-3 text-[#63D7E8]" />
              <span>Google Drive:</span>
              <strong className={isDriveReady ? 'text-[#63D7E8]' : 'text-[#dbfcff]'}>
                {isDriveReady ? 'Ready' : 'Configure'}
              </strong>
            </button>
          </div>
          <span className="text-[#71717A]">
            HTTP 307 Direct Top-Level Redirect · 0 Iframes
          </span>
        </div>
      )}

      {/* Collapsible Delivery Pipeline Handbook */}
      {showGuide && (
        <div className="rounded-lg border border-[#353436] bg-[#201f20] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-white">
              End-to-End Studio Delivery Guide (Upload → Storage → Direct Public URL)
            </h3>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="text-[#A1A1AA] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 text-xs">
            {[
              {
                step: '01 Export',
                title: 'Author Native Build',
                body: 'Export Pano2VR HTML5 Web Output with relative paths (index.html, pano.xml, tiles/), or .glb/.splat/.usdz for sibling services.',
              },
              {
                step: '02 Inspect',
                title: 'Pre-Flight Validation',
                body: 'Drop a .zip archive or folder. VizTR strips root wrapper folders, checks path safety, and parses pano.xml node & floorplan counts.',
              },
              {
                step: '03 Store',
                title: 'Immutable Version Path',
                body: 'Files upload to /{slug}/{service}/v{N}/ on Supabase Storage, S3/R2 CDN, Dual Sync, or Hosting Server without touching live releases.',
              },
              {
                step: '04 Stage',
                title: 'Direct Full-Page Preview',
                body: 'Click Preview Direct on any staged release to inspect the hosted index.html in a clean full-screen tab before going live.',
              },
              {
                step: '05 Promote',
                title: 'Atomic Live Switch',
                body: 'Click Promote to Live (or Rollback) to point /virtual-tour/{slug} instantly via HTTP 307 redirect—zero broken QR codes or caches.',
              },
            ].map((item) => (
              <div key={item.step} className="space-y-1.5 border-t border-[#353436] pt-3">
                <div className="text-[10px] font-mono text-[#dbfcff] uppercase">{item.step}</div>
                <div className="font-display font-semibold text-white">{item.title}</div>
                <p className="text-[11px] text-[#A1A1AA] leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-lg border border-rose-500/40 bg-[#201f20] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={loadWorkspace}
            className="px-3 py-1 rounded-lg border border-[#353436] text-xs font-mono text-white hover:border-[#dbfcff] cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {selectedProject && (
        <>
          {/* Unified Service Track & Spatial Bundle Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#353436] pb-3">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-[#dbfcff] text-[#131314] font-bold'
                  : 'bg-[#201f20] text-[#A1A1AA] border border-[#353436] hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              Project Overview
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('spatial_bundle')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                activeTab === 'spatial_bundle'
                  ? 'bg-[#63D7E8] text-[#131314] font-bold'
                  : 'bg-[#201f20] text-[#dbfcff] border border-[#63D7E8]/40 hover:border-[#63D7E8]'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Spatial Bundle</span>
              {selectedProject.activeBundle && (
                <span
                  className={`text-[10px] tabular-nums ${
                    activeTab === 'spatial_bundle'
                      ? 'text-[#131314]/80'
                      : 'text-[#63D7E8]'
                  }`}
                >
                  v{selectedProject.activeBundle.version} · {selectedProject.activeBundle.enabledServices.length}
                </span>
              )}
            </button>

            {SPATIAL_SERVICE_ORDER.map((svc) => {
              const spec = SPATIAL_SERVICE_CATALOG[svc];
              const track = selectedProject.tracks[svc];
              const Icon = SERVICE_ICONS[svc];
              const liveRel = track?.releases.find((r) => r.id === track.publishedReleaseId);
              const isSelected = activeTab === svc;

              return (
                <button
                  key={svc}
                  type="button"
                  onClick={() => setActiveTab(svc)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#dbfcff] text-[#131314] font-bold'
                      : 'bg-[#201f20] text-[#A1A1AA] border border-[#353436] hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{spec.shortLabel}</span>
                  <span
                    className={`text-[10px] tabular-nums ${
                      isSelected
                        ? 'text-[#131314]/80'
                        : liveRel
                          ? 'text-[#dbfcff]'
                          : 'text-[#71717A]'
                    }`}
                  >
                    {liveRel ? `v${liveRel.version}` : `${track?.releases.length || 0}`}
                  </span>
                </button>
              );
            })}
          </div>

          {/* =============================================================== */}
          {/* TAB 0: UNIFIED SPATIAL BUNDLE MULTI-SERVICE ACTIVATION          */}
          {/* =============================================================== */}
          {activeTab === 'spatial_bundle' && (
            <SpatialBundlePanel
              project={selectedProject}
              storageHealth={storageHealth}
              defaultProvider={uploadProvider}
              onBundleActivated={upsertProjectInState}
              onCopyUrl={handleCopyUrl}
              onOpenQr={handleOpenQr}
              copiedUrl={copiedUrl}
              onNotify={notify}
              driveSession={driveSession}
              selectedDriveItem={selectedDriveItem}
              onClearSelectedDriveItem={() => setSelectedDriveItem(null)}
              onOpenDriveConfig={() => setShowDriveConfigModal(true)}
              onOpenDriveBrowser={(folderId) => {
                setDriveBrowserFolderOverride(folderId);
                setShowDriveBrowserModal(true);
              }}
            />
          )}

          {/* =============================================================== */}
          {/* TAB A: UNIFIED MULTI-SERVICE PROJECT OVERVIEW, MILESTONES & LOG */}
          {/* =============================================================== */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              <div className="xl:col-span-2 space-y-6">
                {/* Multi-Service Matrix */}
                <div className="rounded-lg border border-[#353436] bg-[#201f20] overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#353436] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-display font-bold text-white">
                        {selectedProject.title}
                      </h3>
                      <p className="text-xs font-mono text-[#A1A1AA]">
                        Client: {selectedProject.clientName} · {selectedProject.clientCompany} · Slug: /{selectedProject.slug}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedProject.activeBundle ? (
                        <button
                          type="button"
                          onClick={() => setActiveTab('spatial_bundle')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#131314] border border-[#63D7E8]/60 text-[11px] font-mono text-[#dbfcff] hover:border-[#dbfcff] cursor-pointer"
                        >
                          <Package className="w-3.5 h-3.5 text-[#63D7E8]" />
                          <span>Bundle: {selectedProject.activeBundle.bundleName}</span>
                          <span className="text-[#63D7E8]">
                            (v{selectedProject.activeBundle.version})
                          </span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-mono text-[#dbfcff]">
                          Spatial Service Matrix
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="divide-y divide-[#353436]">
                    {SPATIAL_SERVICE_ORDER.map((svc) => {
                      const spec = SPATIAL_SERVICE_CATALOG[svc];
                      const track = selectedProject.tracks[svc];
                      const Icon = SERVICE_ICONS[svc];
                      const liveRel =
                        track?.enabled !== false
                          ? track?.releases.find((r) => r.id === track.publishedReleaseId)
                          : undefined;
                      const isBundleLive = Boolean(liveRel?.isBundleRelease);
                      const canonicalUrl = spec.canonicalRouteTemplate(
                        track?.canonicalSlug || selectedProject.slug
                      );

                      return (
                        <div
                          key={svc}
                          className={`px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                            isBundleLive
                              ? 'bg-[#131314]/45 hover:bg-[#131314]/70'
                              : 'hover:bg-[#131314]/50'
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Icon className="w-4 h-4 text-[#dbfcff] shrink-0" />
                              <span className="text-sm font-display font-semibold text-white">
                                {spec.label}
                              </span>
                              {isBundleLive && liveRel?.bundleName && (
                                <span className="px-2 py-0.5 rounded-md bg-[#63D7E8]/15 border border-[#63D7E8]/50 text-[10px] font-mono font-bold text-[#dbfcff]">
                                  Live (Bundle) · {liveRel.bundleName}
                                </span>
                              )}
                              <span className="text-[11px] font-mono text-[#71717A]">
                                · {track?.visibility.replace('_', ' ') || 'public'}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-[#A1A1AA] tabular-nums flex flex-wrap items-center gap-x-2">
                              <span
                                className={
                                  liveRel
                                    ? isBundleLive
                                      ? 'text-[#63D7E8] font-semibold'
                                      : 'text-emerald-400 font-semibold'
                                    : 'text-[#71717A]'
                                }
                              >
                                {liveRel
                                  ? isBundleLive
                                    ? `LIVE (BUNDLE) v${liveRel.version}`
                                    : `LIVE v${liveRel.version}`
                                  : 'Inactive'}
                              </span>
                              <span>·</span>
                              <span>{track?.releases.length || 0} version(s)</span>
                              {liveRel && (
                                <>
                                  <span>·</span>
                                  <span>{formatProviderLabel(liveRel.storageProvider)}</span>
                                  <span>·</span>
                                  <span>{formatBytes(liveRel.totalBytes)}</span>
                                </>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-[#71717A] truncate">
                              Canonical URL: <span className="text-[#e5e2e3]">{canonicalUrl}</span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenQr(`${selectedProject.title} — ${spec.shortLabel}`, canonicalUrl)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#131314] border border-[#353436] text-[11px] font-mono text-[#A1A1AA] hover:text-white cursor-pointer"
                              title="Show scannable canonical QR code"
                            >
                              <QrCode className="w-3 h-3 text-[#dbfcff]" />
                              QR
                            </button>

                            <button
                              type="button"
                              onClick={() => handleCopyUrl(canonicalUrl)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#131314] border border-[#353436] text-[11px] font-mono text-[#A1A1AA] hover:text-white cursor-pointer"
                            >
                              {copiedUrl === canonicalUrl ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              Copy
                            </button>

                            <a
                              href={
                                svc === 'virtual_tour'
                                  ? `/api/spatial/launch/${encodeURIComponent(track?.canonicalSlug || selectedProject.slug)}`
                                  : svc === 'vizsplat'
                                    ? `/api/spatial/launch/${encodeURIComponent(track?.canonicalSlug || selectedProject.slug)}?service=vizsplat`
                                    : canonicalUrl
                              }
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#131314] border border-[#353436] hover:border-[#dbfcff] text-[11px] font-mono text-[#dbfcff]"
                            >
                              Launch Direct
                              <ArrowUpRight className="w-3 h-3" />
                            </a>

                            <button
                              type="button"
                              onClick={() => setActiveTab(svc)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#dbfcff] text-[#131314] text-[11px] font-mono font-bold cursor-pointer hover:opacity-90"
                            >
                              Versions
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Cross-Service Project Milestones (Snapshot Tagging) */}
                <div className="rounded-lg border border-[#353436] bg-[#201f20] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Bookmark className="w-4 h-4 text-[#dbfcff]" />
                      <h3 className="text-sm font-display font-bold text-white">
                        Cross-Service Project Milestones
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono text-[#71717A]">
                      Snapshot live versions across all 5 spatial tracks for client handoffs
                    </span>
                  </div>

                  <form onSubmit={handleCreateMilestone} className="flex flex-wrap items-center gap-2.5">
                    <input
                      type="text"
                      value={milestoneLabel}
                      onChange={(e) => setMilestoneLabel(e.target.value)}
                      placeholder="e.g. Phase 3 Client Boardroom Sign-Off"
                      className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#dbfcff]"
                    />
                    <button
                      type="submit"
                      disabled={savingMilestone || !milestoneLabel.trim()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold cursor-pointer disabled:opacity-50"
                    >
                      {savingMilestone ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                      Tag Current Live Versions
                    </button>
                  </form>

                  <div className="divide-y divide-[#353436] border-t border-[#353436]">
                    {selectedProject.milestones.length === 0 ? (
                      <div className="py-4 text-xs font-mono text-[#71717A]">
                        No handoff milestones tagged yet.
                      </div>
                    ) : (
                      selectedProject.milestones.map((ms) => (
                        <div
                          key={ms.id}
                          className="py-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5">
                            <div className="text-xs font-display font-semibold text-white">
                              {ms.label}
                            </div>
                            <div className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                              {Object.keys(ms.versions).length > 0
                                ? Object.entries(ms.versions)
                                    .map(
                                      ([svc, ver]) =>
                                        `${SPATIAL_SERVICE_CATALOG[svc as SpatialServiceType].shortLabel} v${ver}`
                                    )
                                    .join(' · ')
                                : 'No live versions active when tagged'}{' '}
                              · {formatDateTime(ms.createdAt)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteMilestone(ms.id)}
                            className="p-1.5 rounded-lg bg-[#131314] border border-[#353436] text-[#71717A] hover:text-rose-400 cursor-pointer"
                            title="Remove milestone tag"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Project Release Audit Trail */}
              <div className="rounded-lg border border-[#353436] bg-[#201f20] flex flex-col">
                <div className="px-5 py-4 border-b border-[#353436] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-[#dbfcff]" />
                    <h3 className="text-sm font-display font-bold text-white">
                      Release Audit Log
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                    {selectedProject.auditLog.length} events
                  </span>
                </div>
                <div className="divide-y divide-[#353436] max-h-[620px] overflow-y-auto">
                  {selectedProject.auditLog.length === 0 ? (
                    <div className="p-6 text-center text-xs font-mono text-[#71717A]">
                      No release events logged yet.
                    </div>
                  ) : (
                    selectedProject.auditLog.map((evt) => (
                      <div key={evt.id} className="px-5 py-3.5 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                          <span className="uppercase text-[#dbfcff] font-semibold">
                            {evt.action.replace('_', ' ')}
                            {evt.version ? ` · v${evt.version}` : ''}
                          </span>
                          <span className="text-[#71717A] tabular-nums">
                            {formatDateTime(evt.timestamp)}
                          </span>
                        </div>
                        <p className="text-xs text-[#e5e2e3] leading-snug">{evt.detail}</p>
                        <div className="text-[10px] font-mono text-[#71717A]">
                          Operator: {evt.actor}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB B: ACTIVE SERVICE TRACK WORKSPACE (UPLOAD + VERSION LEDGER) */}
          {/* =============================================================== */}
          {activeService && activeTrack && activeSpec && (
            <div className="space-y-6">
              {/* Canonical Direct Route & Visibility Governance Banner */}
              {(() => {
                const liveRel = activeTrack.releases.find(
                  (r) => r.id === activeTrack.publishedReleaseId
                );
                const canonicalUrl = activeSpec.canonicalRouteTemplate(activeTrack.canonicalSlug);
                const launchHref =
                  activeService === 'virtual_tour'
                    ? `/api/spatial/launch/${encodeURIComponent(activeTrack.canonicalSlug)}`
                    : activeService === 'vizsplat'
                      ? `/api/spatial/launch/${encodeURIComponent(activeTrack.canonicalSlug)}?service=vizsplat`
                      : canonicalUrl;

                return (
                  <div className="rounded-lg border border-[#353436] bg-[#201f20] px-5 py-4 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                          <span className="text-white font-semibold">{activeSpec.label}</span>
                          <span className="text-[#71717A]">·</span>
                          <span className={liveRel ? 'text-emerald-400 font-semibold' : 'text-amber-300'}>
                            {liveRel ? `LIVE v${liveRel.version}` : 'No Published Version'}
                          </span>
                          {liveRel?.parsedMetadata.pano2vr && (
                            <>
                              <span className="text-[#71717A]">·</span>
                              <span className="text-[#A1A1AA] tabular-nums">
                                {liveRel.parsedMetadata.pano2vr.nodeCount} nodes · Start:{' '}
                                {liveRel.parsedMetadata.pano2vr.startNodeId || 'node1'}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="text-xs font-mono text-[#A1A1AA] break-all">
                          Permanent Public URL:{' '}
                          <span className="text-[#dbfcff]">{canonicalUrl}</span>
                          {liveRel && (activeService === 'virtual_tour' || activeService === 'vizsplat') && (
                            <span className="text-[#71717A]">
                              {' '}
                              → HTTP 307 → {liveRel.publicEntryUrl}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenQr(`${selectedProject.title} — ${activeSpec.shortLabel}`, canonicalUrl)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-[#A1A1AA] hover:text-white cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5 text-[#dbfcff]" />
                          QR Code
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyUrl(canonicalUrl)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-[#A1A1AA] hover:text-white cursor-pointer"
                        >
                          {copiedUrl === canonicalUrl ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          Copy Link
                        </button>

                        <a
                          href={launchHref}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold hover:opacity-90"
                        >
                          {activeService === 'virtual_tour'
                            ? 'Open Direct Pano2VR Page'
                            : `Launch ${activeSpec.shortLabel}`}
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>

                    {/* Track Visibility & Client Access Gate Controls */}
                    <div className="pt-3 border-t border-[#353436] flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[#A1A1AA]">
                          <Lock className="w-3.5 h-3.5 text-[#dbfcff]" />
                          Access Policy:
                        </span>
                        {(['public', 'client_only', 'private'] as TrackVisibility[]).map((vis) => {
                          const selected = activeTrack.visibility === vis;
                          return (
                            <button
                              key={vis}
                              type="button"
                              disabled={savingVisibility}
                              onClick={() => handleSaveTrackGovernance(vis)}
                              className={`px-2.5 py-1 rounded-md border text-[11px] cursor-pointer transition-colors ${
                                selected
                                  ? 'bg-[#dbfcff]/15 border-[#dbfcff]/50 text-[#dbfcff] font-semibold'
                                  : 'bg-[#131314] border-[#353436] text-[#A1A1AA] hover:text-white'
                              }`}
                            >
                              {vis === 'public'
                                ? 'Public'
                                : vis === 'client_only'
                                  ? 'Client Only'
                                  : 'Private (Paused)'}
                            </button>
                          );
                        })}
                      </div>

                      {activeTrack.visibility === 'client_only' && (
                        <div className="flex items-center gap-2">
                          <KeyRound className="w-3.5 h-3.5 text-[#dbfcff]" />
                          <input
                            type="text"
                            value={accessCodeDraft}
                            onChange={(e) => setAccessCodeDraft(e.target.value)}
                            placeholder="Optional client passcode"
                            className="w-44 px-2.5 py-1 rounded-md bg-[#131314] border border-[#353436] text-xs font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#dbfcff]"
                          />
                          <button
                            type="button"
                            disabled={savingVisibility}
                            onClick={() => handleSaveTrackGovernance('client_only', accessCodeDraft)}
                            className="px-2.5 py-1 rounded-md bg-[#131314] border border-[#353436] hover:border-[#dbfcff] text-[11px] text-white cursor-pointer"
                          >
                            Save Code
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* 2-Column Split: Uploader Left / Version History Right */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* LEFT COLUMN: Upload & Pre-Flight Inspector */}
                <div className="xl:col-span-5 rounded-lg border border-[#353436] bg-[#201f20] p-5 space-y-5">
                  <div className="space-y-1">
                    <h3 className="text-sm font-display font-bold text-white flex items-center gap-2">
                      <UploadCloud className="w-4 h-4 text-[#dbfcff]" />
                      Upload New {activeSpec.shortLabel} Version
                    </h3>
                    <p className="text-xs text-[#A1A1AA] leading-relaxed">
                      {activeSpec.uploadGuide}
                    </p>
                  </div>

                  {/* Drag & Drop Canvas */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      void handleDropDataTransfer(e.dataTransfer, activeService);
                    }}
                    className={`rounded-lg border border-dashed p-5 text-center space-y-3 transition-colors ${
                      isDragging
                        ? 'border-[#dbfcff] bg-[#dbfcff]/10'
                        : 'border-[#353436] bg-[#131314]'
                    }`}
                  >
                    <UploadCloud className="w-6 h-6 text-[#dbfcff] mx-auto" />
                    <div className="space-y-1">
                      <div className="text-xs font-mono text-white font-semibold">
                        Drop {activeService === 'virtual_tour' ? 'Pano2VR .zip or Web Output files' : `${activeSpec.shortLabel} build`} here
                      </div>
                      <div className="text-[11px] font-mono text-[#71717A]">
                        Accepted: {activeSpec.acceptedFormats}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      {activeSpec.supportsZipBundle && (
                        <button
                          type="button"
                          disabled={uploadBusy}
                          onClick={() => zipInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#201f20] border border-[#353436] hover:border-[#dbfcff] text-xs font-mono text-white cursor-pointer"
                        >
                          <FileArchive className="w-3.5 h-3.5 text-[#dbfcff]" />
                          Choose .zip
                        </button>
                      )}

                      {activeSpec.supportsFolderUpload && (
                        <button
                          type="button"
                          disabled={uploadBusy}
                          onClick={() => folderInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#201f20] border border-[#353436] hover:border-[#dbfcff] text-xs font-mono text-white cursor-pointer"
                        >
                          <FolderUp className="w-3.5 h-3.5 text-[#dbfcff]" />
                          Choose Folder
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={uploadBusy}
                        onClick={() => filesInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#201f20] border border-[#353436] hover:border-[#dbfcff] text-xs font-mono text-white cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-[#A1A1AA]" />
                        Choose Files
                      </button>
                    </div>
                  </div>

                  {/* Hidden File Inputs */}
                  <input
                    ref={zipInputRef}
                    type="file"
                    accept=".zip,application/zip"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) inspectZipArchive(f, activeService);
                      e.target.value = '';
                    }}
                  />
                  <input
                    ref={setFolderInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) inspectPickedFiles(e.target.files, activeService);
                      e.target.value = '';
                    }}
                  />
                  <input
                    ref={filesInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) inspectPickedFiles(e.target.files, activeService);
                      e.target.value = '';
                    }}
                  />

                  {/* Storage Target & Release Notes */}
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-[#A1A1AA]">
                        Storage Destination
                      </label>
                      <select
                        value={uploadProvider}
                        onChange={(e) =>
                          setUploadProvider(e.target.value as SpatialStorageProviderId)
                        }
                        className="w-full px-3 py-2 rounded-md bg-[#131314] border border-[#353436] text-xs font-mono text-white focus:outline-none focus:border-[#63D7E8]"
                      >
                        <option value="local">Hosting Server Direct Storage (/hosted-spatial)</option>
                        <option value="google_drive">Google Drive (Shared Fleet)</option>
                        <option value="dual">Dual Sync (Supabase Storage + S3/R2 CDN)</option>
                        <option value="s3_r2">Cloudflare R2 / AWS S3 CDN</option>
                        <option value="supabase">Supabase Storage</option>
                      </select>
                      {uploadProvider === 'google_drive' && (
                        <div className="pt-1.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('spatial_bundle');
                              setDriveBrowserFolderOverride(undefined);
                              setShowDriveBrowserModal(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#63D7E8] hover:bg-[#dbfcff] text-[#131314] text-[11px] font-mono font-bold cursor-pointer"
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                            Browse Shared Drive Files
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowDriveConfigModal(true)}
                            className="px-2.5 py-1.5 rounded-md bg-[#131314] border border-[#353436] hover:border-[#63D7E8] text-[11px] font-mono text-[#dbfcff] cursor-pointer"
                          >
                            Configure Drive
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-[#A1A1AA]">
                        Release Notes
                      </label>
                      <input
                        type="text"
                        value={releaseNotes}
                        onChange={(e) => setReleaseNotes(e.target.value)}
                        placeholder="e.g. Added rooftop dusk panorama and updated skin buttons"
                        className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#dbfcff]"
                      />
                    </div>
                  </div>

                  {/* Pre-Flight Validation Summary */}
                  {staged && (
                    <div className="rounded-lg border border-[#353436] bg-[#131314] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs font-mono">
                        <span
                          className={
                            staged.validation.valid
                              ? 'text-emerald-400 font-semibold'
                              : 'text-rose-400 font-semibold'
                          }
                        >
                          {staged.validation.valid
                            ? 'Pre-Flight Passed'
                            : 'Validation Issues Detected'}
                        </span>
                        <span className="text-[#A1A1AA] tabular-nums">
                          {staged.validation.entries.length} files ·{' '}
                          {formatBytes(staged.validation.totalBytes)}
                        </span>
                      </div>

                      {staged.validation.metadata.pano2vr && (
                        <div className="space-y-2 border-t border-[#353436] pt-2.5 text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                          <div>
                            pano.xml:{' '}
                            <strong className="text-white">
                              {staged.validation.metadata.pano2vr.xmlFound ? 'Parsed' : 'Not present'}
                            </strong>{' '}
                            · {staged.validation.metadata.pano2vr.nodeCount} nodes · Start:{' '}
                            <strong className="text-[#dbfcff]">
                              {staged.validation.metadata.pano2vr.startNodeId || 'node1'}
                            </strong>
                          </div>
                          <div>
                            Floorplan:{' '}
                            {staged.validation.metadata.pano2vr.hasFloorplan ? 'Detected' : 'None'} ·
                            Skin: {staged.validation.metadata.pano2vr.hasSkin ? 'Included' : 'Minimal'}{' '}
                            · WebXR:{' '}
                            {staged.validation.metadata.pano2vr.hasWebXr ? 'Enabled' : 'Standard'} ·
                            Tiles: {staged.validation.metadata.pano2vr.tileFileCount}
                          </div>

                          {staged.validation.htmlCandidates.length > 1 && (
                            <div className="pt-1 space-y-1">
                              <label className="text-[10px] text-[#71717A] uppercase">
                                Entry HTML File
                              </label>
                              <select
                                value={staged.selectedEntryFile ?? ''}
                                onChange={(e) =>
                                  setStaged((prev) =>
                                    prev ? { ...prev, selectedEntryFile: e.target.value } : prev
                                  )
                                }
                                className="w-full px-2.5 py-1.5 rounded bg-[#201f20] border border-[#353436] text-xs font-mono text-white"
                              >
                                {staged.validation.htmlCandidates.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      )}

                      {activeService === 'tabletop_ar' && (
                        <div className="text-[11px] font-mono text-[#A1A1AA] border-t border-[#353436] pt-2">
                          iOS USDZ:{' '}
                          <strong
                            className={
                              staged.validation.metadata.hasUsdz
                                ? 'text-emerald-400'
                                : 'text-amber-300'
                            }
                          >
                            {staged.validation.metadata.hasUsdz ? 'Present' : 'Missing'}
                          </strong>{' '}
                          · Android GLB:{' '}
                          <strong
                            className={
                              staged.validation.metadata.hasGlb
                                ? 'text-emerald-400'
                                : 'text-amber-300'
                            }
                          >
                            {staged.validation.metadata.hasGlb ? 'Present' : 'Missing'}
                          </strong>
                        </div>
                      )}

                      {staged.validation.errors.length > 0 && (
                        <ul className="space-y-1 text-[11px] font-mono text-rose-300">
                          {staged.validation.errors.map((err, idx) => (
                            <li key={idx}>• {err}</li>
                          ))}
                        </ul>
                      )}

                      {staged.validation.warnings.length > 0 && (
                        <ul className="space-y-1 text-[11px] font-mono text-amber-300">
                          {staged.validation.warnings.map((w, idx) => (
                            <li key={idx}>• {w}</li>
                          ))}
                        </ul>
                      )}

                      {staged.validation.valid && (
                        <div className="pt-2 border-t border-[#353436] space-y-3">
                          <label className="inline-flex items-center gap-2 text-xs font-mono text-[#A1A1AA] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={autoPromote}
                              onChange={(e) => setAutoPromote(e.target.checked)}
                              className="accent-[#dbfcff]"
                            />
                            Promote straight to live immediately after upload
                          </label>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={uploadBusy}
                              onClick={handleUploadSubmit}
                              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold hover:opacity-90 cursor-pointer disabled:opacity-50"
                            >
                              {uploadBusy ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  {uploadPhase === 'verifying' ? 'Verifying…' : 'Uploading…'}
                                </>
                              ) : (
                                <>
                                  <UploadCloud className="w-3.5 h-3.5" />
                                  Upload &amp; Create v
                                  {activeTrack.releases.reduce((m, r) => Math.max(m, r.version), 0) +
                                    1}
                                </>
                              )}
                            </button>
                            {uploadBusy ? (
                              <button
                                type="button"
                                onClick={() => abortRef.current?.abort()}
                                className="px-3 py-2 rounded-lg bg-[#201f20] border border-rose-500/40 text-xs font-mono text-rose-300 hover:text-white cursor-pointer"
                              >
                                Cancel
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setStaged(null);
                                  setUploadPhase('idle');
                                  setUploadFeedback('');
                                }}
                                className="px-3 py-2 rounded-lg bg-[#201f20] border border-[#353436] text-xs font-mono text-[#A1A1AA] hover:text-white cursor-pointer"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3-Phase Live Progress & Diagnostic Feedback */}
                  {(uploadBusy || uploadFeedback) && (
                    <div
                      className={`p-3.5 rounded-lg border text-xs font-mono space-y-2 ${
                        uploadPhase === 'error'
                          ? 'border-rose-500/40 bg-[#131314] text-rose-300'
                          : 'border-[#353436] bg-[#131314] text-[#e5e2e3]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {uploadBusy && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#dbfcff] shrink-0" />
                          )}
                          {uploadPhase === 'error' && (
                            <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                          )}
                          <span>{uploadFeedback}</span>
                        </div>
                        {uploadPhase === 'error' && staged?.validation.valid && (
                          <button
                            type="button"
                            onClick={handleUploadSubmit}
                            className="px-2.5 py-1 rounded border border-[#353436] text-[11px] text-white hover:border-[#dbfcff] cursor-pointer shrink-0"
                          >
                            Retry
                          </button>
                        )}
                      </div>
                      {uploadBusy && (
                        <div className="w-full h-1.5 rounded-full bg-[#201f20] overflow-hidden">
                          <div
                            className="h-full bg-[#dbfcff] transition-all duration-300"
                            style={{ width: `${uploadProgressPct}%` }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* RIGHT COLUMN: Per-Service Version History Ledger */}
                <div className="xl:col-span-7 rounded-lg border border-[#353436] bg-[#201f20] overflow-hidden flex flex-col">
                  <div className="px-5 py-4 border-b border-[#353436] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Database className="w-4 h-4 text-[#dbfcff]" />
                      <h3 className="text-sm font-display font-bold text-white">
                        {activeSpec.shortLabel} Version History
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                      {activeTrack.releases.length} immutable release(s)
                    </span>
                  </div>

                  {/* Inline Confirmation Bar for Promote / Rollback */}
                  {confirmSwitch && (
                    <div className="px-5 py-3.5 bg-[#131314] border-b border-[#dbfcff]/40 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs font-mono text-white">
                        {confirmSwitch.mode === 'rollback'
                          ? `Confirm rollback to v${confirmSwitch.release.version}? Canonical URL will switch immediately.`
                          : `Promote v${confirmSwitch.release.version} to live? Canonical URL will redirect immediately.`}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmSwitch(null)}
                          className="px-3 py-1.5 rounded-lg border border-[#353436] text-xs font-mono text-[#A1A1AA] hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            executeVersionSwitch(confirmSwitch.release, confirmSwitch.mode)
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold cursor-pointer"
                        >
                          Confirm {confirmSwitch.mode === 'rollback' ? 'Rollback' : 'Promote'}
                        </button>
                      </div>
                    </div>
                  )}

                  {activeTrack.releases.length === 0 ? (
                    <div className="p-10 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
                      <Layers className="w-7 h-7 text-[#71717A]" />
                      <div className="text-sm font-display font-semibold text-white">
                        No {activeSpec.shortLabel} releases uploaded yet
                      </div>
                      <p className="text-xs text-[#A1A1AA] max-w-sm">
                        Upload your first build on the left to generate v1 with immutable versioned hosting and instant promote/rollback controls.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#353436]">
                      {activeTrack.releases.map((rel) => {
                        const isLive =
                          activeTrack.publishedReleaseId === rel.id || rel.status === 'live';
                        const liveRelease = activeTrack.releases.find(
                          (r) => r.id === activeTrack.publishedReleaseId
                        );
                        const isRollbackCandidate =
                          !isLive && Boolean(liveRelease && rel.version < liveRelease.version);
                        const isBusy = busyReleaseId === rel.id;

                        return (
                          <div
                            key={rel.id}
                            className={`px-5 py-4 space-y-3 transition-colors ${
                              isLive ? 'bg-[#131314]/60' : 'hover:bg-[#131314]/35'
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                                  <span className="text-sm font-bold text-white tabular-nums">
                                    v{rel.version}
                                  </span>
                                  <span
                                    className={
                                      isLive
                                        ? 'text-[#dbfcff] font-bold uppercase'
                                        : rel.status === 'ready'
                                          ? 'text-amber-300 uppercase'
                                          : 'text-[#71717A] uppercase'
                                    }
                                  >
                                    {isLive ? '● LIVE' : rel.status === 'ready' ? 'STAGED' : 'ARCHIVED'}
                                  </span>
                                  {rel.bundleName && (
                                    <span className="px-2 py-0.5 rounded-md bg-[#63D7E8]/15 border border-[#63D7E8]/50 text-[10px] font-mono font-bold text-[#dbfcff]">
                                      Bundle: {rel.bundleName}
                                    </span>
                                  )}
                                  <span className="text-[#71717A]">·</span>
                                  <span className="text-[#A1A1AA]">
                                    {formatProviderLabel(rel.storageProvider)}
                                  </span>
                                  <span className="text-[#71717A]">·</span>
                                  <span className="text-[#A1A1AA] tabular-nums">
                                    {rel.fileCount} files · {formatBytes(rel.totalBytes)}
                                  </span>
                                </div>

                                {rel.bundleServices && rel.bundleServices.length > 0 && (
                                  <div className="text-[11px] font-mono text-[#63D7E8]">
                                    Active Services:{' '}
                                    {rel.bundleServices
                                      .map((k) => SPATIAL_BUNDLE_SERVICES[k]?.shortLabel || k)
                                      .join(' · ')}
                                  </div>
                                )}

                                <p className="text-xs text-[#e5e2e3] leading-relaxed">
                                  {rel.releaseNotes}
                                </p>

                                <div className="text-[11px] font-mono text-[#71717A] tabular-nums flex flex-wrap items-center gap-x-2">
                                  <span>Entry: {rel.entryFile}</span>
                                  <span>·</span>
                                  <span>SHA {rel.checksumSha256.slice(0, 10)}</span>
                                  {rel.parsedMetadata.pano2vr && (
                                    <>
                                      <span>·</span>
                                      <span>
                                        {rel.parsedMetadata.pano2vr.nodeCount} nodes
                                        {rel.parsedMetadata.pano2vr.hasFloorplan
                                          ? ' · Floorplan'
                                          : ''}
                                        {rel.parsedMetadata.pano2vr.hasWebXr ? ' · WebXR' : ''}
                                      </span>
                                    </>
                                  )}
                                  <span>·</span>
                                  <span>{formatDateTime(rel.createdAt)}</span>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                <a
                                  href={rel.publicEntryUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#131314] border border-[#353436] hover:border-[#dbfcff] text-[11px] font-mono text-[#e5e2e3]"
                                >
                                  Preview Direct
                                  <ArrowUpRight className="w-3 h-3 text-[#dbfcff]" />
                                </a>

                                {!isLive && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      setConfirmSwitch({
                                        release: rel,
                                        mode: isRollbackCandidate ? 'rollback' : 'promote',
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#dbfcff] text-[#131314] text-[11px] font-mono font-bold cursor-pointer hover:opacity-90 disabled:opacity-50"
                                  >
                                    {isBusy ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : isRollbackCandidate ? (
                                      <RotateCcw className="w-3 h-3" />
                                    ) : (
                                      <CheckCircle2 className="w-3 h-3" />
                                    )}
                                    {isRollbackCandidate ? 'Rollback' : 'Promote Live'}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => {
                                    setInspectedRelease(rel);
                                    setHealthResult(null);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#131314] border border-[#353436] hover:border-[#dbfcff] text-[11px] font-mono text-[#A1A1AA] hover:text-white cursor-pointer"
                                >
                                  <FileCode2 className="w-3 h-3" />
                                  Files
                                </button>

                                {!isLive && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    title="Delete archived release and free storage"
                                    onClick={() => handleDeleteRelease(rel)}
                                    className="p-1.5 rounded-lg bg-[#131314] border border-[#353436] hover:border-rose-500/50 text-[#71717A] hover:text-rose-400 cursor-pointer disabled:opacity-50"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* SLIDE-OVER: FILE MANIFEST & ENTRY HEALTH INSPECTOR */}
      {inspectedRelease && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70">
          <div className="w-full max-w-xl bg-[#201f20] border-l border-[#353436] h-full flex flex-col">
            <div className="px-5 py-4 border-b border-[#353436] flex items-center justify-between">
              <div>
                <div className="text-xs font-mono text-[#dbfcff] uppercase">
                  Release File Manifest · v{inspectedRelease.version}
                </div>
                <h4 className="text-base font-display font-bold text-white">
                  {inspectedRelease.storagePrefix}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setInspectedRelease(null)}
                className="p-1.5 rounded-lg bg-[#131314] border border-[#353436] text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="rounded-lg bg-[#131314] border border-[#353436] p-4 space-y-2 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-[#A1A1AA]">Storage Provider</span>
                  <span className="text-white">
                    {formatProviderLabel(inspectedRelease.storageProvider)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#A1A1AA]">Direct Hosted URL</span>
                  <a
                    href={inspectedRelease.publicEntryUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#dbfcff] hover:underline truncate max-w-[300px]"
                  >
                    {inspectedRelease.publicEntryUrl}
                  </a>
                </div>
                {inspectedRelease.mirrorEntryUrl && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#A1A1AA]">Failover Mirror URL</span>
                    <span className="text-[#e5e2e3] truncate max-w-[300px]">
                      {inspectedRelease.mirrorEntryUrl}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-[#A1A1AA]">SHA-256 Digest</span>
                  <span className="text-[#e5e2e3] tabular-nums">
                    {inspectedRelease.checksumSha256.slice(0, 20)}…
                  </span>
                </div>
              </div>

              {activeService === 'virtual_tour' && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-mono text-[#A1A1AA]">
                    Active Entry HTML File
                  </label>
                  <select
                    value={inspectedRelease.entryFile ?? ''}
                    onChange={(e) => handleUpdateEntryFile(inspectedRelease, e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white"
                  >
                    {inspectedRelease.files
                      .filter((f) => /\.(html|htm)$/i.test(f.relativePath))
                      .map((f) => (
                        <option key={f.relativePath} value={f.relativePath}>
                          {f.relativePath}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 rounded-lg bg-[#131314] border border-[#353436] px-4 py-3">
                <div className="text-xs font-mono">
                  <div className="text-white font-semibold flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#dbfcff]" />
                    Entry URL Health Probe
                  </div>
                  <div className="text-[11px] text-[#A1A1AA]">
                    {healthResult?.checking
                      ? 'Checking entry file availability…'
                      : healthResult
                        ? healthResult.detail
                        : 'Confirm hosted entry responds with HTTP 200.'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={healthResult?.checking}
                  onClick={() => handleVerifyHealth(inspectedRelease)}
                  className="px-3 py-1.5 rounded-lg bg-[#201f20] border border-[#353436] hover:border-[#dbfcff] text-xs font-mono text-white cursor-pointer"
                >
                  {healthResult?.checking ? 'Checking…' : 'Verify Now'}
                </button>
              </div>

              <div className="rounded-lg border border-[#353436] bg-[#131314] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#353436] flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
                  <span>Stored Objects ({inspectedRelease.files.length})</span>
                  <span className="tabular-nums">{formatBytes(inspectedRelease.totalBytes)}</span>
                </div>
                <div className="divide-y divide-[#353436]/60 max-h-[340px] overflow-y-auto">
                  {inspectedRelease.files.map((f) => (
                    <div
                      key={f.relativePath}
                      className="px-4 py-2 flex items-center justify-between gap-2 text-[11px] font-mono"
                    >
                      <span
                        className={
                          f.relativePath === inspectedRelease.entryFile
                            ? 'text-[#dbfcff] font-semibold truncate'
                            : 'text-[#e5e2e3] truncate'
                        }
                      >
                        {f.relativePath}
                      </span>
                      <span className="text-[#71717A] tabular-nums shrink-0">
                        {formatBytes(f.sizeBytes)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CANONICAL QR CODE */}
      {qrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-lg border border-[#353436] bg-[#201f20] p-5 space-y-4 text-center">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-mono font-bold text-white truncate">
                {qrModal.title}
              </div>
              <button
                type="button"
                onClick={() => setQrModal(null)}
                className="text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrModal.dataUrl}
              alt={qrModal.title}
              className="mx-auto rounded-lg border border-[#353436]"
            />
            <p className="text-[11px] font-mono text-[#dbfcff] break-all">{qrModal.url}</p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <a
                href={qrModal.dataUrl}
                download={`${selectedProject?.slug || 'viztr'}-qr.png`}
                className="px-3.5 py-1.5 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold"
              >
                Download PNG
              </a>
              <button
                type="button"
                onClick={() => handleCopyUrl(qrModal.url)}
                className="px-3.5 py-1.5 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white cursor-pointer"
              >
                Copy URL
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE NEW UNIFIED MULTI-SERVICE PROJECT */}
      {showNewProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleCreateProject}
            className="w-full max-w-lg rounded-lg border border-[#353436] bg-[#201f20] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-mono text-[#dbfcff] uppercase">
                  Unified Spatial Container
                </div>
                <h3 className="text-lg font-display font-bold text-white">
                  Create Multi-Service Project
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewProject(false)}
                className="text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-mono text-[#A1A1AA]">Project Title *</label>
                <input
                  required
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Emerald Bay Penthouse"
                  className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white focus:outline-none focus:border-[#dbfcff]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono text-[#A1A1AA]">
                  Canonical URL Slug (optional)
                </label>
                <input
                  type="text"
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value)}
                  placeholder="emerald-bay-penthouse"
                  className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white focus:outline-none focus:border-[#dbfcff]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-[#A1A1AA]">Client Name</label>
                  <input
                    type="text"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="Principal Architect"
                    className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white focus:outline-none focus:border-[#dbfcff]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-[#A1A1AA]">Organization</label>
                  <input
                    type="text"
                    value={newClientCompany}
                    onChange={(e) => setNewClientCompany(e.target.value)}
                    placeholder="Development Group"
                    className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white focus:outline-none focus:border-[#dbfcff]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono text-[#A1A1AA]">
                  Default Storage Provider
                </label>
                <select
                  value={newStorageDefault}
                  onChange={(e) =>
                    setNewStorageDefault(e.target.value as SpatialStorageProviderId)
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white"
                >
                  <option value="local">Hosting Server Direct Storage</option>
                  <option value="google_drive">Google Drive (Shared Fleet)</option>
                  <option value="dual">Dual Sync (Supabase + S3/R2)</option>
                  <option value="s3_r2">S3 / Cloudflare R2 CDN</option>
                  <option value="supabase">Supabase Storage</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#353436]">
              <button
                type="button"
                onClick={() => setShowNewProject(false)}
                className="px-3.5 py-2 rounded-md border border-[#353436] text-xs font-mono text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingProject || !newTitle.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold cursor-pointer disabled:opacity-50"
              >
                {creatingProject && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Create Project
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Google Drive (Shared Fleet) Connection & Folder Config Modal */}
      <GoogleDriveConnectionModal
        open={showDriveConfigModal}
        onClose={() => setShowDriveConfigModal(false)}
        session={driveSession}
        signingIn={driveSigningIn}
        onSignIn={handleGoogleDriveSignIn}
        onSignOut={handleGoogleDriveSignOut}
        onSharedFolderSaved={(folderId) => {
          setDriveSharedFolderId(folderId);
          setStorageHealth((prev) =>
            prev
              ? {
                  ...prev,
                  google_drive: {
                    ...prev.google_drive,
                    sharedFolderId: folderId,
                  },
                }
              : prev
          );
        }}
        onOpenBrowser={() => {
          setDriveBrowserFolderOverride(undefined);
          setShowDriveBrowserModal(true);
        }}
        onNotify={notify}
      />

      {/* Shared Google Drive File & Folder Picker Modal */}
      <GoogleDriveBrowserModal
        open={showDriveBrowserModal}
        onClose={() => setShowDriveBrowserModal(false)}
        session={driveSession}
        signingIn={driveSigningIn}
        onSignIn={handleGoogleDriveSignIn}
        onOpenConfig={() => setShowDriveConfigModal(true)}
        initialFolderId={driveBrowserFolderOverride}
        onSelectItem={(item) => {
          setSelectedDriveItem(item);
          setActiveTab('spatial_bundle');
          notify(`Selected Google Drive item "${item.name}" for Spatial Bundle sync.`, 'info');
        }}
      />
    </div>
  );
}
