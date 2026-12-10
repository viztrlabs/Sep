'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ExternalLink, Globe } from 'lucide-react';

interface EditorClientProps {
  config: Record<string, any>;
}

export default function EditorClient({ config }: EditorClientProps) {
  const projectId = config?.project?.id || '1';
  const projectName = config?.project?.name || `Project ${projectId}`;

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#131314] flex flex-col font-mono text-white">
      <header className="h-11 px-4 bg-[#171718] border-b border-[#353436] flex items-center justify-between z-20 select-none">
        <div className="flex items-center gap-2.5 text-xs">
          <Link
            href="/admin/dashboard?section=spatial-pipeline"
            className="flex items-center gap-1 text-[#A1A1AA] hover:text-[#dbfcff] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Spatial Releases</span>
          </Link>
          <span className="text-[#3f3f46]">/</span>
          <span className="text-[#63D7E8] font-semibold">Pano2VR Production Handoff</span>
          <span className="text-[#3f3f46]">/</span>
          <span className="text-white truncate max-w-xs">{projectName}</span>
        </div>

        <Link
          href="/virtual-tour/azure-sky-villa"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#63D7E8]/15 border border-[#63D7E8]/40 text-[11px] font-semibold text-[#dbfcff] hover:bg-[#63D7E8]/25 transition-colors"
        >
          <span>Live Pano2VR Showcase</span>
          <ExternalLink className="w-3 h-3" />
        </Link>
      </header>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-lg bg-[#201f20] border border-[#353436] p-6 space-y-4 text-center">
          <div className="w-10 h-10 mx-auto rounded-md bg-[#63D7E8]/10 border border-[#63D7E8]/30 flex items-center justify-center text-[#63D7E8]">
            <Globe className="w-5 h-5" />
          </div>
          <h1 className="text-base font-bold text-white">Local Pano2VR Authoring Active</h1>
          <p className="text-xs text-[#A1A1AA] leading-relaxed">
            The legacy local PlayCanvas editor service has been retired. Export your HTML5 Web Output bundle from Pano2VR on your workstation and publish it in Spatial Releases.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Link
              href="/admin/dashboard?section=spatial-pipeline"
              className="px-3.5 py-2 rounded-md bg-[#63D7E8]/15 border border-[#63D7E8]/50 text-xs font-semibold text-[#dbfcff] hover:bg-[#63D7E8]/25 transition-colors"
            >
              Upload Pano2VR Release
            </Link>
            <Link
              href="/xr-world/virtual-tour/tour-builder"
              className="px-3.5 py-2 rounded-md bg-[#131314] border border-[#353436] text-xs text-[#A1A1AA] hover:text-white transition-colors"
            >
              Open VR Tour Builder
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
