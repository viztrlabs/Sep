'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Compass, Loader2, ShieldAlert } from 'lucide-react';

/**
 * Direct-Route Pano2VR Product Handoff (Zero Iframes).
 *
 * Rather than wrapping Pano2VR HTML5 builds inside an <iframe> (which breaks mobile
 * pinch-zoom, gyroscope orientation, and WebXR fullscreen), this component verifies
 * the target URL and redirects the top-level browser window directly to the hosted
 * Pano2VR index.html product page.
 */
function isSafeDirectTourUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('/hosted-spatial/') && !trimmed.includes('..')) return true;
  if (trimmed.startsWith('/virtual-tour/') && !trimmed.includes('..')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function Pano2VrPlayer({
  entryUrl,
  title,
  className,
}: {
  entryUrl: string;
  title?: string;
  className?: string;
}) {
  const [redirecting, setRedirecting] = useState(false);
  const safe = Boolean(entryUrl) && isSafeDirectTourUrl(entryUrl);

  useEffect(() => {
    if (!safe) return;
    setRedirecting(true);
    const timer = window.setTimeout(() => {
      window.location.replace(entryUrl);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [entryUrl, safe]);

  if (!entryUrl) {
    return (
      <div className={className || 'flex items-center justify-center h-full min-h-[360px] bg-[#131314] px-6'}>
        <div className="max-w-md w-full border border-[#353436] bg-[#201f20] rounded-xl p-6 text-center space-y-3">
          <Compass className="w-6 h-6 text-[#dbfcff] mx-auto" />
          <h3 className="text-base font-display font-bold text-[#e5e2e3]">
            No Pano2VR Release Published Yet
          </h3>
          <p className="text-xs text-[#A1A1AA] leading-relaxed">
            Upload a Pano2VR Web Output .zip or folder inside the Spatial Delivery Workspace and promote a version to activate direct full-page routing.
          </p>
          <Link
            href="/admin/dashboard?section=spatial-pipeline"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold"
          >
            Open Spatial Pipeline
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  if (!safe) {
    return (
      <div className={className || 'flex items-center justify-center h-full min-h-[360px] bg-[#131314] px-6'}>
        <div className="max-w-md w-full border border-rose-500/40 bg-[#201f20] rounded-xl p-6 text-center space-y-2">
          <ShieldAlert className="w-6 h-6 text-rose-400 mx-auto" />
          <h3 className="text-sm font-display font-bold text-[#e5e2e3]">Blocked Unverified Tour URL</h3>
          <p className="text-xs font-mono text-[#A1A1AA]">
            Direct Pano2VR redirects only allow HTTPS cloud storage or same-origin hosted paths.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={className || 'flex items-center justify-center h-full min-h-[360px] bg-[#131314] px-6'}>
      <div className="max-w-md w-full border border-[#353436] bg-[#201f20] rounded-xl p-6 text-center space-y-4">
        <div className="flex items-center justify-center gap-2 text-[#dbfcff]">
          {redirecting ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Compass className="w-5 h-5" />
          )}
          <span className="text-xs font-mono uppercase tracking-wider">Direct Full-Page Handoff</span>
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-display font-bold text-[#e5e2e3]">
            {title || 'Launching Pano2VR Experience'}
          </h3>
          <p className="text-xs text-[#A1A1AA]">
            Opening the standalone hosted Pano2VR product page with full WebGL, gyroscope, and mobile viewport control.
          </p>
        </div>
        <a
          href={entryUrl}
          className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold hover:opacity-90 transition-opacity"
        >
          Open Direct Pano2VR Product Page
          <ArrowUpRight className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
