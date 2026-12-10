'use client';

import React from 'react';
import Link from 'next/link';
import { Box, ArrowRight } from 'lucide-react';

export default function Creator3DEditorPage() {
  return (
    <main className="min-h-screen bg-zinc-950 text-white flex items-center justify-center pt-20">
      <div className="text-center max-w-2xl mx-auto px-6 space-y-6">
        <div className="p-4 rounded-lg bg-cyan-500/10 border border-cyan-500/20 w-fit mx-auto">
          <Box className="w-12 h-12 text-cyan-400 mx-auto" />
        </div>
        <h1 className="text-4xl font-bold font-display">Spatial Production Pipeline</h1>
        <p className="text-zinc-400 text-lg">
          All 3DGS, VR, and 360° scenes are authored locally in Pano2VR and published directly through Spatial Releases.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link
            href="/admin/dashboard?section=spatial-pipeline"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-cyan-400 text-black text-sm font-semibold hover:bg-cyan-300 transition-colors"
          >
            <span>Open Spatial Releases</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/virtual-tour/azure-sky-villa"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-zinc-700 text-zinc-200 text-sm hover:border-cyan-400/50 transition-colors"
          >
            <span>Launch Pano2VR Showcase</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
