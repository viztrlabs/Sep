'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { X, Copy, Check, ArrowUpRight, Smartphone, Box, ExternalLink } from 'lucide-react';
import {
  ANDROID_SCENE_VIEWER_INTENT_URL,
  NORDIC_PAVILION_USDZ_PATH,
  detectARPlatform,
  type ARPlatformCapabilities,
} from '@/lib/webar';

export interface SpatialQRTarget {
  title: string;
  subtitle: string;
  experiencePath: string;
  formatLabel: string;
  isWebAR?: boolean;
  usdzPath?: string;
  androidIntentUrl?: string;
}

interface SpatialQRPopoverProps {
  target: SpatialQRTarget | null;
  onClose: () => void;
}

export default function SpatialQRPopover({ target, onClose }: SpatialQRPopoverProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [fullUrl, setFullUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [platform, setPlatform] = useState<ARPlatformCapabilities>({
    isIOS: false,
    supportsQuickLook: false,
    isAndroid: false,
    isMobile: false,
  });

  useEffect(() => {
    if (!target) return;
    let active = true;
    setPlatform(detectARPlatform());

    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'https://viztrs.ai.studio';

    // Desktop QR encodes the direct zero-login AR launcher URL when in WebAR mode
    const qrPath = target.isWebAR ? '/ar-launch' : target.experiencePath;
    const resolvedUrl = `${origin}${qrPath}`;
    setFullUrl(resolvedUrl);

    QRCode.toDataURL(resolvedUrl, {
      width: 384,
      margin: 1,
      color: {
        dark: '#101316',
        light: '#FFFFFF',
      },
    })
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      active = false;
      window.removeEventListener('keydown', handleKey);
    };
  }, [target, onClose]);

  if (!target) return null;

  const usdzHref = target.usdzPath || NORDIC_PAVILION_USDZ_PATH;
  const androidIntentHref = target.androidIntentUrl || ANDROID_SCENE_VIEWER_INTENT_URL;
  const showNativeARLinks = Boolean(target.isWebAR || target.usdzPath);
  const isIOSNative = platform.supportsQuickLook || platform.isIOS;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted iframe; keep URL selectable
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="spatial-qr-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101316]/80"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] text-[var(--vz-text-primary)] p-6 sm:p-7 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-[var(--vz-accent)] font-semibold">
              <Smartphone className="w-3.5 h-3.5" />
              <span>Desktop-to-Mobile {target.formatLabel}</span>
            </div>
            <h3 id="spatial-qr-title" className="font-display text-lg font-bold">
              {target.title}
            </h3>
            <p className="text-xs text-[var(--vz-text-secondary)]">{target.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR dialog"
            className="p-2 rounded-lg border border-[var(--vz-border)] text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] hover:border-[var(--vz-accent)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Native iOS Quick Look & Android Scene Viewer Direct Launchers */}
        {showNativeARLinks && (isIOSNative || platform.isAndroid) && (
          <div className="space-y-2.5">
            {isIOSNative && (
              <a
                rel="ar"
                href={usdzHref}
                className="group block rounded-xl overflow-hidden border-2 border-[var(--vz-accent)] bg-[#090d16] shadow-lg"
              >
                <div className="relative h-32 w-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/viztr/xr-webar.jpg"
                    alt="Launch Nordic Pavilion in iOS AR Quick Look"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#090d16]/90 via-transparent to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#63D7E8] text-[#090d16] font-mono text-xs font-bold">
                      <Box className="w-3.5 h-3.5" />
                      <span>Launch Native Apple Quick Look (.usdz)</span>
                    </span>
                  </div>
                </div>
              </a>
            )}

            {platform.isAndroid && (
              <a
                href={androidIntentHref}
                className="w-full inline-flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#63D7E8] text-[#090d16] font-mono text-xs font-bold shadow-lg"
              >
                <span className="inline-flex items-center gap-2">
                  <Smartphone className="w-4 h-4" />
                  <span>Open in Android Scene Viewer (.glb)</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            )}
          </div>
        )}

        {/* High-contrast white QR plate for reliable camera scanning in dark & light themes */}
        <div className="flex flex-col items-center justify-center p-5 rounded-xl bg-white border border-[var(--vz-border)]">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt={`QR code for ${target.title}`}
              width={192}
              height={192}
              referrerPolicy="no-referrer"
              className="w-48 h-48 object-contain"
            />
          ) : (
            <div className="w-48 h-48 flex items-center justify-center text-xs text-[#525C66]">
              Generating QR…
            </div>
          )}
          <div className="mt-3 text-[11px] font-mono text-[#525C66] text-center">
            {showNativeARLinks
              ? 'Scan with iPhone or Android camera — opens native AR directly on your table'
              : 'Point iOS or Android camera to launch instantly — zero app install'}
          </div>
        </div>

        {/* Direct Native Format Links (iOS Quick Look USDZ + Android Scene Viewer Intent) */}
        {showNativeARLinks && !isIOSNative && !platform.isAndroid && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <a
              rel="ar"
              href={usdzHref}
              className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-accent)] text-xs font-mono font-semibold text-[var(--vz-text-primary)] transition-colors"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/viztr/xr-webar.jpg"
                alt="iOS Quick Look USDZ"
                width={18}
                height={18}
                referrerPolicy="no-referrer"
                className="w-4 h-4 rounded object-cover shrink-0"
              />
              <span>iOS Quick Look (.usdz)</span>
            </a>

            <a
              href={androidIntentHref}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-accent)] text-xs font-mono font-semibold text-[var(--vz-text-primary)] transition-colors"
            >
              <Smartphone className="w-3.5 h-3.5 text-[var(--vz-accent)] shrink-0" />
              <span>Android Scene Viewer</span>
            </a>
          </div>
        )}

        {/* Direct URL + Actions */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)]">
            <span className="text-xs font-mono text-[var(--vz-text-secondary)] truncate flex-1 select-all">
              {fullUrl}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold text-[var(--vz-accent)] hover:bg-[var(--vz-bg-surface)] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border border-[var(--vz-border)] text-xs font-semibold text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
            <Link
              href={showNativeARLinks ? '/ar-launch' : target.experiencePath}
              prefetch={false}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <span>{showNativeARLinks ? 'Open Direct AR Page' : 'Launch Live Experience'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

