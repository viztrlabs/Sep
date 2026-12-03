'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  Box,
  Check,
  Compass,
  Glasses,
  Layers,
  Maximize2,
  Settings,
  Smartphone,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import WebXROrbitEngineViewport from '@/components/spatial/engines/WebXROrbitEngineViewport';
import WebARTabletopEngineViewport from '@/components/spatial/engines/WebARTabletopEngineViewport';
import WebXRImmersiveVREngineViewport from '@/components/spatial/engines/WebXRImmersiveVREngineViewport';
import MatterportTourEngineViewport from '@/components/spatial/engines/MatterportTourEngineViewport';
import SparkJSSplatEngineViewport from '@/components/spatial/engines/SparkJSSplatEngineViewport';

export type SpatialServiceType = 'WEBXR' | 'AR' | 'VR' | 'TOUR' | 'SPLAT';

export interface UniversalSpatialDashboardProps {
  projectTitle: string;
  projectSlug: string;
  initialService?: SpatialServiceType;
  embedded?: boolean;
  models?: {
    glbUrl?: string;
    usdzUrl?: string;
    panoramaTourSlug?: string;
    splatUrl?: string;
    colliderMeshUrl?: string;
  };
}

const DEFAULT_SPLAT_URL =
  'https://huggingface.co/cakewalk/splat-data/resolve/main/train.splat';

export default function UniversalSpatialDashboard({
  projectTitle,
  projectSlug,
  initialService = 'AR',
  embedded = false,
  models = {},
}: UniversalSpatialDashboardProps) {
  const [activeService, setActiveService] = useState<SpatialServiceType>(initialService);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Engine-specific states
  const [sunAngle, setSunAngle] = useState(45);
  const [splatLodScale, setSplatLodScale] = useState(1.0);
  const [measureTapeActive, setMeasureTapeActive] = useState(false);
  const [arScale, setArScale] = useState<'1:1' | '1:50' | '1:100'>('1:50');
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [arQrDataUrl, setArQrDataUrl] = useState<string | null>(null);

  const handleLaunchMobileAr = async () => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://viztr.vercel.app';
    const url = await QRCode.toDataURL(`${origin}/xr-world/webar?project=${encodeURIComponent(projectSlug)}`, {
      width: 240,
      margin: 2,
    });
    setArQrDataUrl(url);
  };

  const handleCopyEmbed = () => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://viztr.vercel.app';
    const snippet = `<iframe src="${origin}/xr-world/dashboard?project=${encodeURIComponent(
      projectSlug
    )}&service=${activeService}" width="100%" height="680" frameborder="0" allowfullscreen allow="xr-spatial-tracking; gyroscope; accelerometer"></iframe>`;
    navigator.clipboard.writeText(snippet);
    setCopiedEmbed(true);
    setTimeout(() => setCopiedEmbed(false), 2000);
  };

  return (
    <div
      className={`relative w-full bg-[#07090e] text-white overflow-hidden select-none flex flex-col font-sans ${
        embedded ? 'h-[680px] rounded-2xl border border-white/10 shadow-2xl' : 'h-screen'
      }`}
    >
      {/* 1. TOP HEADER & ACTIVE SERVICE BADGE */}
      <header className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between px-6 py-4 bg-gradient-to-b from-black/80 via-black/40 to-transparent pointer-events-none">
        <div className="flex items-center gap-3 pointer-events-auto">
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/30 text-cyan-400 font-mono text-[11px] tracking-wider uppercase">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            {activeService} ENGINE ACTIVE
          </div>
          <span className="text-sm font-medium text-white/90 truncate max-w-[260px] sm:max-w-none">
            {projectTitle}
          </span>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          {embedded && (
            <Link
              href={`/xr-world/dashboard?project=${encodeURIComponent(projectSlug)}&service=${activeService}`}
              className="p-2 rounded-lg border bg-black/60 border-white/10 text-neutral-300 hover:text-white transition-all"
              title="Open Full-Screen Universal Hub"
            >
              <Maximize2 className="w-4 h-4" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
            className={`p-2 rounded-lg border transition-all cursor-pointer ${
              isSettingsOpen
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                : 'bg-black/60 border-white/10 text-neutral-400 hover:text-white'
            }`}
            title="Service Configuration"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* 2. DYNAMIC 3D ENGINE VIEWPORT CONTAINER (unmounts & disposes on service switch) */}
      <main className="relative flex-1 w-full h-full overflow-hidden">
        {activeService === 'WEBXR' && (
          <WebXROrbitEngineViewport
            key="engine-webxr"
            glbUrl={models.glbUrl}
            sunAngle={sunAngle}
          />
        )}

        {activeService === 'AR' && (
          <WebARTabletopEngineViewport
            key="engine-ar"
            glbUrl={models.glbUrl}
            usdzUrl={models.usdzUrl}
            scalePreset={arScale}
          />
        )}

        {activeService === 'VR' && (
          <WebXRImmersiveVREngineViewport
            key="engine-vr"
            glbUrl={models.glbUrl}
            colliderMeshUrl={models.colliderMeshUrl}
          />
        )}

        {activeService === 'TOUR' && (
          <MatterportTourEngineViewport
            key="engine-tour"
            tourSlug={models.panoramaTourSlug || 'obsidian-pavilion-tour'}
            measureTape={measureTapeActive}
          />
        )}

        {activeService === 'SPLAT' && (
          <SparkJSSplatEngineViewport
            key="engine-splat"
            splatUrl={models.splatUrl || DEFAULT_SPLAT_URL}
            colliderMeshUrl={models.colliderMeshUrl}
            lodScale={splatLodScale}
            title={projectTitle}
          />
        )}
      </main>

      {/* 3. DYNAMIC BOTTOM DOCK CONTROLS */}
      <footer className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2.5 pointer-events-auto max-w-4xl w-[94%]">
        {/* Dynamic Contextual Toolbar */}
        <div className="flex flex-wrap items-center justify-center gap-2 px-4 py-2 rounded-xl bg-black/80 backdrop-blur-xl border border-white/10 text-xs font-mono shadow-2xl">
          {activeService === 'WEBXR' && (
            <div className="flex items-center gap-4">
              <span className="text-neutral-400 flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5 text-amber-400" /> Solar Angle
              </span>
              <input
                type="range"
                min="0"
                max="360"
                value={sunAngle}
                onChange={(e) => setSunAngle(Number(e.target.value))}
                className="w-28 accent-cyan-400 h-1 bg-white/20 rounded cursor-pointer"
              />
              <span className="text-cyan-400 w-9">{sunAngle}°</span>
            </div>
          )}

          {activeService === 'AR' && (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-neutral-400">Model Scale:</span>
              {(['1:1', '1:50', '1:100'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setArScale(s)}
                  className={`px-2.5 py-1 rounded text-[11px] border cursor-pointer ${
                    arScale === s
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                      : 'border-white/10 text-neutral-400 hover:text-white'
                  }`}
                >
                  {s}
                </button>
              ))}
              <div className="h-4 w-px bg-white/10 mx-1" />
              <button
                type="button"
                onClick={() => void handleLaunchMobileAr()}
                className="px-3 py-1 rounded bg-cyan-400 text-black font-semibold tracking-wide hover:bg-cyan-300 transition-colors cursor-pointer"
              >
                LAUNCH MOBILE AR
              </button>
            </div>
          )}

          {activeService === 'VR' && (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-neutral-400">Headset Status:</span>
              <span className="text-emerald-400 flex items-center gap-1">● Ready (WebXR 6DoF)</span>
              <Link
                href="/xr-world/virtual-reality"
                className="px-3 py-1 rounded bg-[#26d0ce] text-black font-bold uppercase tracking-wider hover:brightness-110"
              >
                ENTER VR (QUEST / VISION PRO)
              </Link>
            </div>
          )}

          {activeService === 'TOUR' && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMeasureTapeActive(!measureTapeActive)}
                className={`px-3 py-1 rounded border flex items-center gap-1.5 cursor-pointer ${
                  measureTapeActive
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                    : 'border-white/10 text-neutral-400 hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Measure Tape {measureTapeActive ? '(ON)' : '(OFF)'}</span>
              </button>
              <span className="text-neutral-400">Transitions: 650ms Dolly</span>
            </div>
          )}

          {activeService === 'SPLAT' && (
            <div className="flex items-center gap-3">
              <span className="text-neutral-400 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> SparkJS 2.0 LoD:
              </span>
              <select
                value={splatLodScale}
                onChange={(e) => setSplatLodScale(Number(e.target.value))}
                className="bg-neutral-900 border border-white/20 rounded px-2 py-0.5 text-cyan-300 cursor-pointer"
              >
                <option value={1.0}>Desktop Ultra (1.0x)</option>
                <option value={0.6}>Mobile / Quest Balanced (0.6x)</option>
                <option value={0.3}>Performance Low (0.3x)</option>
              </select>
            </div>
          )}
        </div>

        {/* 5-SERVICE SWITCHER PILL DOCK */}
        <div className="flex flex-wrap items-center justify-center p-1.5 rounded-2xl bg-neutral-950/90 backdrop-blur-2xl border border-white/10 shadow-2xl gap-1">
          {[
            { id: 'WEBXR', label: 'WebXR Orbit', icon: Box },
            { id: 'AR', label: 'Tabletop AR', icon: Smartphone },
            { id: 'VR', label: '1:1 VR Headset', icon: Glasses },
            { id: 'TOUR', label: '16K Virtual Tour', icon: Compass },
            { id: 'SPLAT', label: 'VizSplat (3DGS)', icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeService === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveService(tab.id as SpatialServiceType)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-mono text-xs uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/60 shadow-[0_0_20px_rgba(38,208,206,0.3)]'
                    : 'text-neutral-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </footer>

      {/* 4. SERVICE CONFIGURATION / INSPECTOR DRAWER */}
      {isSettingsOpen && (
        <aside className="absolute top-16 right-6 w-80 p-5 rounded-2xl bg-neutral-950/95 backdrop-blur-2xl border border-white/10 shadow-2xl z-40 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h4 className="text-xs font-mono tracking-widest text-cyan-400 uppercase">
              Engine Parameters
            </h4>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(false)}
              className="text-neutral-400 hover:text-white text-xs cursor-pointer"
            >
              ✕
            </button>
          </div>
          <div className="space-y-3 text-xs">
            <div className="flex justify-between text-neutral-400">
              <span>Active Engine:</span>
              <span className="text-white font-mono">{activeService}</span>
            </div>
            <div className="flex justify-between text-neutral-400">
              <span>Shader Tier:</span>
              <span className="text-emerald-400 font-mono">PBR / WebGL2</span>
            </div>
            <div className="flex justify-between text-neutral-400">
              <span>Frame Cap:</span>
              <span className="text-white font-mono">60 FPS (90 FPS VR)</span>
            </div>
            <div className="pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={handleCopyEmbed}
                className="w-full py-2 rounded-lg bg-neutral-900 border border-white/10 hover:border-cyan-400 text-neutral-200 text-center tracking-wide flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedEmbed && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                <span>{copiedEmbed ? 'Copied Iframe Embed!' : 'Copy Iframe Embed Code'}</span>
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Mobile AR QR Modal */}
      {arQrDataUrl && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-xs rounded-2xl bg-[#131314] border border-white/15 p-5 space-y-3 text-center">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-cyan-300 uppercase">
                Scan for Mobile AR
              </span>
              <button
                type="button"
                onClick={() => setArQrDataUrl(null)}
                className="p-1 rounded text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={arQrDataUrl}
              alt="Mobile AR QR Code"
              className="mx-auto rounded-xl border border-white/10"
            />
            <p className="text-[11px] font-mono text-neutral-400">
              iOS QuickLook &amp; Android SceneViewer ({arScale})
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
