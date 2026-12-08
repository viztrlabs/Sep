'use client';

import React, { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import JSZip from 'jszip';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  FileArchive,
  FolderUp,
  Loader2,
  Package,
} from 'lucide-react';
import { validateServiceBundle, type BundleValidationResult } from '@/lib/spatial/pano-xml';
import type { SpatialStorageProviderId } from '@/lib/storage/dual-storage';

interface UploadedReleaseSummary {
  version: number;
  publicEntryUrl: string;
  canonicalUrl: string;
  storageProvider: string;
  fileCount: number;
  totalBytes: number;
  checksum: string;
  nodeCount?: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function Pano2VrPackageEditor({
  experienceId,
  projectId = 'sp-azure-sky-villa',
}: {
  experienceId: string;
  projectId?: string;
}) {
  const [phase, setPhase] = useState<'idle' | 'inspecting' | 'uploading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState<string>('');
  const [storageProvider, setStorageProvider] = useState<SpatialStorageProviderId>('dual');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [autoPromote, setAutoPromote] = useState(true);
  const [preview, setPreview] = useState<BundleValidationResult | null>(null);
  const [stagedZip, setStagedZip] = useState<File | null>(null);
  const [stagedFiles, setStagedFiles] = useState<Array<{ file: File; relativePath: string }>>([]);
  const [result, setResult] = useState<UploadedReleaseSummary | null>(null);

  const folderInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);

  const inspectZip = useCallback(async (file: File) => {
    setPhase('inspecting');
    setMessage(`Inspecting ${file.name} and parsing pano.xml…`);
    setResult(null);
    try {
      const zip = await JSZip.loadAsync(file);
      const rawEntries: Array<{ relativePath: string; sizeBytes: number }> = [];
      let panoXml: string | null = null;

      for (const entry of Object.values(zip.files)) {
        if (entry.dir) continue;
        const uncompressed =
          (entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
        rawEntries.push({ relativePath: entry.name, sizeBytes: uncompressed });
        const lower = entry.name.replace(/\\/g, '/').toLowerCase();
        if (lower === 'pano.xml' || lower.endsWith('/pano.xml')) {
          panoXml = await entry.async('text');
        }
      }

      const validation = validateServiceBundle('virtual_tour', rawEntries, panoXml);
      setPreview(validation);
      setStagedZip(file);
      setStagedFiles([]);

      if (!validation.valid) {
        setPhase('error');
        setMessage(validation.errors[0] || 'Invalid Pano2VR archive.');
      } else {
        setPhase('idle');
        setMessage(`Ready to upload ${validation.entries.length} files (${validation.entryFile}).`);
      }
    } catch (err) {
      setPhase('error');
      setMessage(err instanceof Error ? err.message : 'Unable to read .zip archive.');
    }
  }, []);

  const inspectFolder = useCallback(async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setPhase('inspecting');
    setMessage('Inspecting Pano2VR Web Output folder and parsing pano.xml…');
    setResult(null);
    try {
      const files = Array.from(fileList);
      const mapped = files.map((file) => {
        const rel =
          ((file as unknown as { webkitRelativePath?: string }).webkitRelativePath) || file.name;
        return { file, relativePath: rel };
      });

      const xmlFile = mapped.find((m) => {
        const lower = m.relativePath.replace(/\\/g, '/').toLowerCase();
        return lower === 'pano.xml' || lower.endsWith('/pano.xml');
      });
      const panoXml = xmlFile ? await xmlFile.file.text() : null;

      const validation = validateServiceBundle(
        'virtual_tour',
        mapped.map((m) => ({ relativePath: m.relativePath, sizeBytes: m.file.size })),
        panoXml
      );

      setPreview(validation);
      setStagedZip(null);
      setStagedFiles(mapped);

      if (!validation.valid) {
        setPhase('error');
        setMessage(validation.errors[0] || 'Invalid Pano2VR folder.');
      } else {
        setPhase('idle');
        setMessage(`Ready to upload ${validation.entries.length} files (${validation.entryFile}).`);
      }
    } catch (err) {
      setPhase('error');
      setMessage(err instanceof Error ? err.message : 'Unable to read folder.');
    }
  }, []);

  const handleUpload = async () => {
    if (!preview?.valid) return;
    setPhase('uploading');
    setMessage('Uploading Pano2VR bundle to versioned storage…');

    try {
      const formData = new FormData();
      formData.set('serviceType', 'virtual_tour');
      formData.set('storageProvider', storageProvider);
      formData.set('releaseNotes', releaseNotes || `Pano2VR upload (${experienceId})`);
      formData.set('autoPromote', String(autoPromote));
      if (preview.entryFile) {
        formData.set('entryFile', preview.entryFile);
      }

      if (stagedZip) {
        formData.set('zipFile', stagedZip);
      } else {
        for (const item of stagedFiles) {
          formData.append('files', item.file);
          formData.append('relativePaths', item.relativePath);
        }
      }

      const res = await fetch(`/api/spatial/projects/${encodeURIComponent(projectId)}/releases`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Upload failed.');
      }

      const rel = data.release;
      const slug = data.project?.tracks?.virtual_tour?.canonicalSlug || data.project?.slug || projectId;
      setResult({
        version: rel.version,
        publicEntryUrl: rel.publicEntryUrl,
        canonicalUrl: `/virtual-tour/${encodeURIComponent(slug)}`,
        storageProvider: rel.storageProvider,
        fileCount: rel.fileCount,
        totalBytes: rel.totalBytes,
        checksum: String(rel.checksumSha256 || '').slice(0, 12),
        nodeCount: rel.parsedMetadata?.pano2vr?.nodeCount,
      });
      setPhase('done');
      setMessage(`Published v${rel.version} (${rel.fileCount} files · ${formatBytes(rel.totalBytes)}).`);
    } catch (err) {
      setPhase('error');
      setMessage(err instanceof Error ? err.message : 'Unable to upload Pano2VR release.');
    }
  };

  const busy = phase === 'inspecting' || phase === 'uploading';

  return (
    <div className="rounded-xl border border-[#353436] bg-[#201f20] p-6 space-y-5 text-[#e5e2e3]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Package className="w-4 h-4 text-[#dbfcff]" />
          <h3 className="text-base font-display font-bold text-white">
            Pano2VR Direct-Route Package Importer
          </h3>
        </div>
        <span className="text-[11px] font-mono text-[#A1A1AA]">
          .zip + Folder · pano.xml Parser · Zero Iframe
        </span>
      </div>

      <p className="text-xs text-[#A1A1AA] leading-relaxed">
        Upload either a compressed <code className="font-mono text-[#e5e2e3]">.zip</code> Pano2VR Web Output archive or an extracted export folder containing{' '}
        <code className="font-mono text-[#e5e2e3]">index.html</code>,{' '}
        <code className="font-mono text-[#e5e2e3]">pano.xml</code>, and{' '}
        <code className="font-mono text-[#e5e2e3]">tiles/</code>. Live versions redirect visitors straight to the hosted product page.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => zipInputRef.current?.click()}
          className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#131314] border border-[#353436] hover:border-[#dbfcff] text-xs font-mono text-white transition-colors cursor-pointer disabled:opacity-50"
        >
          <FileArchive className="w-4 h-4 text-[#dbfcff]" />
          Select Pano2VR .zip Archive
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => folderInputRef.current?.click()}
          className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#131314] border border-[#353436] hover:border-[#dbfcff] text-xs font-mono text-white transition-colors cursor-pointer disabled:opacity-50"
        >
          <FolderUp className="w-4 h-4 text-[#dbfcff]" />
          Select Web Output Folder
        </button>
      </div>

      <input
        ref={zipInputRef}
        type="file"
        accept=".zip,application/zip"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) inspectZip(f);
          e.target.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        {...({ webkitdirectory: 'true', directory: 'true' } as Record<string, string>)}
        className="hidden"
        onChange={(e) => {
          inspectFolder(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div className="space-y-1">
          <label className="text-[11px] font-mono text-[#A1A1AA]">Storage Target</label>
          <select
            value={storageProvider}
            onChange={(e) => setStorageProvider(e.target.value as SpatialStorageProviderId)}
            className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white focus:outline-none focus:border-[#dbfcff]"
          >
            <option value="dual">Dual Sync (Supabase + S3/R2)</option>
            <option value="s3_r2">Cloudflare R2 / AWS S3 CDN</option>
            <option value="supabase">Supabase Storage</option>
            <option value="local">Hosting Server Direct Storage</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-mono text-[#A1A1AA]">Release Notes</label>
          <input
            type="text"
            value={releaseNotes}
            onChange={(e) => setReleaseNotes(e.target.value)}
            placeholder="e.g. Updated atrium skin and 16K tiles"
            className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#dbfcff]"
          />
        </div>
      </div>

      {preview?.valid && (
        <div className="p-4 rounded-lg bg-[#131314] border border-[#353436] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="text-[#dbfcff] font-semibold">
              Pre-Flight Validated · Entry: {preview.entryFile}
            </span>
            <span className="text-[#A1A1AA] tabular-nums">
              {preview.entries.length} files · {formatBytes(preview.totalBytes)}
            </span>
          </div>
          {preview.metadata.pano2vr && (
            <div className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
              pano.xml: {preview.metadata.pano2vr.xmlFound ? 'Parsed' : 'Not found'} ·{' '}
              {preview.metadata.pano2vr.nodeCount} nodes · Start:{' '}
              {preview.metadata.pano2vr.startNodeId || 'node1'} · Floorplan:{' '}
              {preview.metadata.pano2vr.hasFloorplan ? 'Yes' : 'No'} · WebXR:{' '}
              {preview.metadata.pano2vr.hasWebXr ? 'Enabled' : 'Standard'}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-mono text-[#A1A1AA] cursor-pointer">
              <input
                type="checkbox"
                checked={autoPromote}
                onChange={(e) => setAutoPromote(e.target.checked)}
                className="accent-[#dbfcff]"
              />
              Promote directly to live after upload
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={handleUpload}
              className="px-4 py-2 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Uploading…' : 'Upload & Version Release'}
            </button>
          </div>
        </div>
      )}

      {message && (
        <div className="p-3.5 rounded-lg border border-[#353436] bg-[#131314] space-y-2">
          <div className="flex items-center gap-2 text-xs">
            {busy && <Loader2 className="w-4 h-4 animate-spin text-[#dbfcff] shrink-0" />}
            {phase === 'done' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
            {phase === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
            <span className={phase === 'error' ? 'text-rose-300' : 'text-[#e5e2e3]'}>{message}</span>
          </div>

          {result && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-mono text-[#A1A1AA]">
              <span className="tabular-nums">
                v{result.version} · {result.storageProvider} · SHA {result.checksum}
                {result.nodeCount ? ` · ${result.nodeCount} nodes` : ''}
              </span>
              <div className="flex items-center gap-3">
                <a
                  href={result.publicEntryUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#A1A1AA] hover:text-white"
                >
                  Direct Hosted HTML
                  <ArrowUpRight className="w-3 h-3" />
                </a>
                <Link
                  href={result.canonicalUrl}
                  className="inline-flex items-center gap-1 text-[#dbfcff] hover:underline"
                >
                  Launch Canonical Tour
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
