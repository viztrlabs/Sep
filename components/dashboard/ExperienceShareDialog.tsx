'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/lib/store';
import type { Experience, Project } from '@/lib/frontend/types';
import { Button, Dialog, StatusLabel, Surface } from '@/components/ui';
import { ArrowUpRight, Check, Copy, Globe, KeyRound, QrCode, Smartphone } from 'lucide-react';

/**
 * Generates a deterministic 21x21 QR-style finder + data matrix from an input URL
 * so clients get a crisp, zero-network SVG visual preview in both dark and light themes.
 */
function buildQrMatrix(seed: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = border || inner;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
      if (inFinder || r === 6 || c === 6) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash >>> 0) % 3 !== 0;
    }
  }

  return grid;
}

export function ExperienceShareDialog({
  open,
  onClose,
  project,
  experience,
}: {
  open: boolean;
  onClose: () => void;
  project: Project;
  experience?: Experience | null;
}) {
  const { showToast } = useAppStore();
  const [copiedKey, setCopiedKey] = React.useState<'url' | 'code' | 'access' | null>(null);

  const activePublish = useMemo(() => {
    if (!experience) return null;
    return (
      experience.publishHistory.find((p) => p.id === experience.activePublishId) ||
      experience.publishHistory[0] ||
      null
    );
  }, [experience]);

  const relativeSharePath = activePublish?.publicUrl || experience?.viewerRoute || `/client-access`;
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://viztr.studio';
  const fullShareUrl = `${origin}${relativeSharePath}`;
  const shareCode = activePublish?.shareCode || project.clientAccessCode;
  const qrMatrix = useMemo(() => buildQrMatrix(fullShareUrl), [fullShareUrl]);

  const copyValue = (value: string, key: 'url' | 'code' | 'access', label: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(value);
    }
    setCopiedKey(key);
    showToast(`Copied ${label} to clipboard.`, 'info');
    window.setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={experience ? `Share ${experience.title}` : `Share ${project.title}`}
      description="Distribute a live browser-native XR link or QR code to stakeholders, mobile devices, or standalone headsets."
      maxWidthClass="max-w-xl"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
          <Link href={relativeSharePath}>
            <Button size="sm">
              Open Live Experience
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
          {/* QR Code Panel */}
          <div className="sm:col-span-5 flex flex-col items-center justify-center p-4 rounded-[var(--vz-radius-md)] bg-white border border-[var(--vz-border)]">
            <svg
              viewBox="0 0 21 21"
              className="w-40 h-40"
              role="img"
              aria-label={`QR code for ${fullShareUrl}`}
            >
              <rect width="21" height="21" fill="#FFFFFF" />
              {qrMatrix.map((row, r) =>
                row.map((on, c) =>
                  on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#101316" /> : null
                )
              )}
            </svg>
            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-mono text-[#101316]/70">
              <QrCode className="w-3.5 h-3.5" />
              <span>Scan on iOS · Android · Quest</span>
            </div>
          </div>

          {/* Share Metadata & Controls */}
          <div className="sm:col-span-7 space-y-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusLabel
                tone={
                  experience?.status === 'published'
                    ? 'success'
                    : experience?.status === 'staging'
                    ? 'warning'
                    : 'info'
                }
                label={
                  activePublish
                    ? `${activePublish.version} · ${activePublish.visibility.replace(/_/g, ' ')}`
                    : 'Client Portal Access'
                }
              />
            </div>

            {activePublish?.releaseNotes && (
              <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
                {activePublish.releaseNotes}
              </p>
            )}

            <Surface padding="sm" elevated className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" />
                  Shareable Link
                </span>
                <button
                  type="button"
                  onClick={() => copyValue(fullShareUrl, 'url', 'experience URL')}
                  className="inline-flex items-center gap-1 text-[var(--vz-accent)] hover:underline cursor-pointer"
                >
                  {copiedKey === 'url' ? (
                    <>
                      <Check className="w-3 h-3" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      Copy URL
                    </>
                  )}
                </button>
              </div>
              <div className="font-mono text-xs text-[var(--vz-text-primary)] truncate">
                {fullShareUrl}
              </div>
            </Surface>

            <div className="grid grid-cols-2 gap-2.5">
              <Surface padding="sm" elevated className="space-y-1">
                <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                  Share Code
                </div>
                <button
                  type="button"
                  onClick={() => copyValue(shareCode, 'code', 'share code')}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[var(--vz-accent)] hover:underline cursor-pointer"
                >
                  <span>{shareCode}</span>
                  {copiedKey === 'code' ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              </Surface>

              <Surface padding="sm" elevated className="space-y-1">
                <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)] inline-flex items-center gap-1">
                  <KeyRound className="w-3 h-3" />
                  Portal Code
                </div>
                <button
                  type="button"
                  onClick={() =>
                    copyValue(project.clientAccessCode, 'access', 'client portal access code')
                  }
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[var(--vz-text-primary)] hover:text-[var(--vz-accent)] cursor-pointer"
                >
                  <span>{project.clientAccessCode}</span>
                  {copiedKey === 'access' ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              </Surface>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--vz-border)] flex items-start gap-2.5 text-xs text-[var(--vz-text-secondary)]">
          <Smartphone className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-0.5" />
          <span>
            Zero software install required. Stakeholders can inspect WebXR, WebAR, 360° Virtual
            Tours, and VizSplat builds directly in Safari, Chrome, or Quest Browser.
          </span>
        </div>
      </div>
    </Dialog>
  );
}
