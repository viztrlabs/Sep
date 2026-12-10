'use client';

import React from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { ArrowLeft, Sparkles, Download, Layers, ExternalLink } from 'lucide-react';

const SplatEditorCanvas = dynamic(
  () => import('@/components/editor/splat/SplatEditorCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-[#0A0D10] flex items-center justify-center text-xs font-mono text-[#63D7E8]">
        Mounting PlayCanvas SuperSplat WebGL Engine…
      </div>
    ),
  }
);

export default function CreatorSuperSplatPage() {
  return (
    <div className="h-screen w-screen bg-[#0A0D10] text-[#F3F0E9] flex flex-col overflow-hidden">
      {/* SuperSplat Editor Header */}
      <header className="h-12 border-b border-white/10 bg-[#10141A] px-4 flex items-center justify-between gap-4 shrink-0 z-20">
        <div className="flex items-center gap-3">
          <Link
            href="/xr-world"
            className="flex items-center gap-1.5 text-xs font-mono text-neutral-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>XR World</span>
          </Link>
          <div className="h-4 w-px bg-white/20" />
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#63D7E8]" />
            <span className="text-xs font-mono font-bold text-white">Spatial Viewport</span>
            <span className="text-[10px] font-mono text-neutral-400 bg-white/5 px-2 py-0.5 rounded">Pano2VR Authoring</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/virtual-tour/azure-sky-villa"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#63D7E8]/40 bg-[#63D7E8]/15 text-[#63D7E8] text-xs font-mono font-bold hover:bg-[#63D7E8]/25 transition-colors"
          >
            <span>Pano2VR Showcase</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/admin/spaces"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-mono text-white transition-colors"
          >
            <Layers className="w-3.5 h-3.5 text-[#63D7E8]" />
            <span>SPHR Space Editor</span>
          </Link>
          <Link
            href="/experience/nordic-pavilion-webxr"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#63D7E8] text-[#0A0D10] text-xs font-mono font-bold hover:bg-[#82E2F0] transition-colors"
          >
            <span>Preview Client View</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      {/* SuperSplat Editor Canvas Mount */}
      <main className="flex-1 relative w-full h-full overflow-hidden">
        <SplatEditorCanvas className="w-full h-full" />
      </main>
    </div>
  );
}
