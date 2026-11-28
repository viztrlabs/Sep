'use client';

import React, { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Package,
  UploadCloud,
} from 'lucide-react';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { Button, Surface } from '@/components/ui';

/**
 * Pano2VR Tour Package Inspector & Registration Component
 *
 * Preserves full client-side Pano2VR folder & .zip JSZip extraction, entry
 * auto-detection (`index.html`, `pano.html`, `tour.html`), and deterministic
 * SHA-256 package fingerprinting, routed cleanly through FrontendDataProvider
 * during the Frontend-First phase (zero direct Supabase browser SDK dependency).
 */

interface ExtractedPackageFile {
  relativePath: string;
  size: number;
}

interface PackageState {
  phase: 'idle' | 'reading' | 'registering' | 'done' | 'error';
  message?: string;
  totalFiles: number;
  totalBytes: number;
  entryFile?: string;
  checksum?: string;
  viewerUrl?: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function Pano2VrPackageEditor({
  experienceId,
  projectId = 'proj-solarium-tower',
}: {
  experienceId: string;
  projectId?: string;
}) {
  const { registerTourPackage } = useFrontendData();
  const [state, setState] = useState<PackageState>({
    phase: 'idle',
    totalFiles: 0,
    totalBytes: 0,
  });
  const folderInputRef = useRef<HTMLInputElement>(null);

  const collectFolder = async (files: FileList): Promise<ExtractedPackageFile[]> => {
    const out: ExtractedPackageFile[] = [];
    for (const f of Array.from(files)) {
      const rel = ((f as unknown as { webkitRelativePath?: string }).webkitRelativePath) || f.name;
      const parts = rel.split('/');
      if (parts.length > 1) parts.shift();
      const relativePath = parts.join('/');
      if (!relativePath) continue;
      out.push({ relativePath, size: f.size });
    }
    return out;
  };

  const collectZip = async (file: File): Promise<ExtractedPackageFile[]> => {
    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(file);
    const out: ExtractedPackageFile[] = [];
    const entries = Object.values(zip.files).filter((e) => !e.dir);
    const topNames = new Set(entries.map((e) => e.name.split('/')[0]));
    const stripTop = topNames.size === 1 && !topNames.has('index.html');
    for (const entry of entries) {
      const name = stripTop ? entry.name.split('/').slice(1).join('/') : entry.name;
      if (!name || name.startsWith('__MACOSX') || name.includes('/.')) continue;
      const blob = await entry.async('blob');
      out.push({ relativePath: name, size: blob.size });
    }
    return out;
  };

  const autoDetectEntry = (files: ExtractedPackageFile[]): string | null => {
    const candidates = ['index.html', 'pano.html', 'tour.html'];
    for (const c of candidates) {
      if (files.some((f) => f.relativePath === c)) return c;
    }
    const html = files.find((f) => f.relativePath.toLowerCase().endsWith('.html'));
    return html ? html.relativePath : null;
  };

  const sha256Hex = async (files: ExtractedPackageFile[]): Promise<string> => {
    const enc = new TextEncoder();
    const summary = files
      .map((f) => `${f.relativePath}:${f.size}`)
      .sort()
      .join('|');
    const digest = await crypto.subtle.digest('SHA-256', enc.encode(summary));
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  };

  const onFilesPicked = useCallback(
    async (fileList: FileList | null, mode: 'folder' | 'zip') => {
      if (!fileList || fileList.length === 0) return;
      setState({
        phase: 'reading',
        message: 'Inspecting Pano2VR package structure…',
        totalFiles: 0,
        totalBytes: 0,
      });

      try {
        const files =
          mode === 'zip' ? await collectZip(fileList[0]) : await collectFolder(fileList);
        const entry = autoDetectEntry(files);
        if (!entry) {
          throw new Error(
            'No entry .html found in the package (expected index.html from Pano2VR Web Output).'
          );
        }

        const totalBytes = files.reduce((acc, f) => acc + f.size, 0);
        setState({
          phase: 'registering',
          message: `Verified ${files.length} files (${entry}). Registering package manifest…`,
          totalFiles: files.length,
          totalBytes,
          entryFile: entry,
        });

        const checksum = await sha256Hex(files);
        const registered = registerTourPackage({
          projectId,
          title: `Pano2VR Tour Package (${experienceId})`,
          entryFile: entry,
          fileCount: files.length,
          totalBytes,
        });

        setState({
          phase: 'done',
          message: `Registered ${files.length} files (${formatBytes(totalBytes)}) with entry ${entry}.`,
          totalFiles: files.length,
          totalBytes,
          entryFile: entry,
          checksum: checksum.slice(0, 12),
          viewerUrl: registered.viewerUrl,
        });
      } catch (err) {
        setState({
          phase: 'error',
          message: err instanceof Error ? err.message : 'Unable to process Pano2VR package.',
          totalFiles: 0,
          totalBytes: 0,
        });
      }
    },
    [experienceId, projectId, registerTourPackage]
  );

  const busy = state.phase === 'reading' || state.phase === 'registering';

  return (
    <Surface padding="md" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Package className="w-4 h-4 text-[var(--vz-accent)]" />
          <h3 className="text-sm font-display font-semibold text-[var(--vz-text-primary)]">
            Pano2VR Tour Package Importer
          </h3>
        </div>
        <span className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
          JSZip · Auto-Entry
        </span>
      </div>

      <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
        Select a Pano2VR Web Output folder containing{' '}
        <code className="font-mono text-[var(--vz-text-primary)]">index.html</code>,{' '}
        <code className="font-mono text-[var(--vz-text-primary)]">pano2vr_player.js</code>, and{' '}
        <code className="font-mono text-[var(--vz-text-primary)]">tiles/</code> — or upload a{' '}
        <code className="font-mono text-[var(--vz-text-primary)]">.zip</code> archive to validate and
        register the package manifest.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="sm"
          loading={busy}
          disabled={!experienceId}
          onClick={() => folderInputRef.current?.click()}
        >
          {!busy && <UploadCloud className="w-4 h-4" />}
          Select Output Folder
        </Button>

        <label
          htmlFor="pano2vr-zip-input"
          className="inline-flex items-center h-9 px-3 rounded-[var(--vz-radius-sm)] border border-[var(--vz-border)] bg-[var(--vz-bg-elevated)] text-xs font-medium text-[var(--vz-text-primary)] hover:border-[var(--vz-border-strong)] cursor-pointer transition-colors"
        >
          Upload .zip Archive
        </label>
      </div>

      <input
        ref={folderInputRef}
        type="file"
        multiple
        {...({ webkitdirectory: 'true', directory: 'true' } as Record<string, string>)}
        className="hidden"
        onChange={(e) => onFilesPicked(e.target.files, 'folder')}
      />
      <input
        id="pano2vr-zip-input"
        type="file"
        accept=".zip"
        className="hidden"
        onChange={(e) => onFilesPicked(e.target.files, 'zip')}
      />

      {state.phase !== 'idle' && (
        <div className="p-3.5 rounded-[var(--vz-radius-md)] border border-[var(--vz-border)] bg-[var(--vz-bg-elevated)] space-y-2">
          <div className="flex items-center gap-2 text-xs">
            {busy && <Loader2 className="w-4 h-4 animate-spin text-[var(--vz-accent)] shrink-0" />}
            {state.phase === 'done' && (
              <CheckCircle2 className="w-4 h-4 text-[var(--vz-success)] shrink-0" />
            )}
            {state.phase === 'error' && (
              <AlertCircle className="w-4 h-4 text-[var(--vz-danger)] shrink-0" />
            )}
            <span
              className={
                state.phase === 'error'
                  ? 'text-[var(--vz-danger)]'
                  : 'text-[var(--vz-text-primary)]'
              }
            >
              {state.message}
            </span>
          </div>

          {state.phase === 'done' && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-mono text-[var(--vz-text-tertiary)]">
              <span>
                Fingerprint: {state.checksum} · {state.totalFiles} files
              </span>
              {state.viewerUrl && (
                <Link
                  href={state.viewerUrl}
                  className="inline-flex items-center gap-1 text-[var(--vz-accent)] hover:underline"
                >
                  Open in Virtual Tour Viewer
                  <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </Surface>
  );
}
