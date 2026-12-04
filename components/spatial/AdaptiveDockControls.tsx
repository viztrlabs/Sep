'use client';

import React from 'react';
import {
  Box,
  Compass,
  Glasses,
  Layers,
  QrCode,
  RotateCcw,
  Ruler,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  SERVICE_TABS,
  type ArScalePreset,
  type SpatialServiceType,
  type SpatialSplatTelemetry,
  type SpatialTourTelemetry,
  type VrHeadsetStatus,
} from '@/lib/xr/universal-state';

const TAB_ICONS: Record<SpatialServiceType, React.ElementType> = {
  WEBXR: Box,
  AR: Smartphone,
  VR: Glasses,
  TOUR: Compass,
  SPLAT: Layers,
};

export interface AdaptiveDockControlsProps {
  activeService: SpatialServiceType;
  onSelectService: (service: SpatialServiceType) => void;

  // WEBXR
  sunAngle: number;
  onChangeSunAngle: (angle: number) => void;
  onResetOrbit: () => void;

  // AR
  arScale: ArScalePreset;
  onChangeArScale: (scale: ArScalePreset) => void;
  onTriggerNativeAr: () => void;
  onOpenMobileQr: () => void;

  // VR
  vrStatus: VrHeadsetStatus;
  vrCollisionSnap: boolean;
  onToggleVrCollisionSnap: () => void;
  onTriggerVrSession: () => void;

  // TOUR
  measureTapeActive: boolean;
  onToggleMeasureTape: () => void;
  onClearMeasureTape: () => void;
  tourTelemetry: SpatialTourTelemetry | null;
  onSelectTourStation: (stationId: string) => void;

  // SPLAT
  splatLodScale: number;
  onChangeSplatLodScale: (scale: number) => void;
  onTriggerSplatFlyIn: () => void;
  splatTelemetry: SpatialSplatTelemetry | null;
}

export default function AdaptiveDockControls({
  activeService,
  onSelectService,
  sunAngle,
  onChangeSunAngle,
  onResetOrbit,
  arScale,
  onChangeArScale,
  onTriggerNativeAr,
  onOpenMobileQr,
  vrStatus,
  vrCollisionSnap,
  onToggleVrCollisionSnap,
  onTriggerVrSession,
  measureTapeActive,
  onToggleMeasureTape,
  onClearMeasureTape,
  tourTelemetry,
  onSelectTourStation,
  splatLodScale,
  onChangeSplatLodScale,
  onTriggerSplatFlyIn,
  splatTelemetry,
}: AdaptiveDockControlsProps) {
  return (
    <footer className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 pointer-events-auto max-w-4xl w-[95%]">
      {/* CONTEXTUAL ENGINE CONTROLS */}
      <div className="flex flex-wrap items-center justify-center gap-2.5 px-4 py-2 rounded-xl bg-black/75 backdrop-blur-xl border border-white/15 text-xs font-mono shadow-2xl">
        {activeService === 'WEBXR' && (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <label
              htmlFor="viztr-sun-angle"
              className="text-neutral-300 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span>Solar Angle</span>
            </label>
            <input
              id="viztr-sun-angle"
              type="range"
              min={10}
              max={85}
              value={sunAngle}
              onChange={(e) => onChangeSunAngle(Number(e.target.value))}
              className="w-28 accent-cyan-400 h-1.5 bg-white/20 rounded cursor-pointer"
            />
            <span className="text-cyan-300 tabular-nums w-9 text-right whitespace-nowrap shrink-0">
              {sunAngle}°
            </span>
            <div className="h-4 w-px bg-white/15 hidden sm:block" />
            <button
              type="button"
              onClick={onResetOrbit}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-neutral-200 hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Orbit</span>
            </button>
          </div>
        )}

        {activeService === 'AR' && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="text-neutral-300 whitespace-nowrap shrink-0">Scale:</span>
            {(['1:1', '1:50', '1:100'] as const).map((preset) => {
              const active = arScale === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeArScale(preset)}
                  aria-pressed={active}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] border whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-semibold'
                      : 'border-white/15 text-neutral-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {preset}
                </button>
              );
            })}
            <div className="h-4 w-px bg-white/15 mx-0.5 hidden sm:block" />
            <button
              type="button"
              onClick={onTriggerNativeAr}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-neutral-950 font-semibold tracking-wide whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
            >
              QuickLook / SceneViewer
            </button>
            <button
              type="button"
              onClick={onOpenMobileQr}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-neutral-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              <QrCode className="w-3.5 h-3.5 text-cyan-300" />
              <span>Mobile QR</span>
            </button>
          </div>
        )}

        {activeService === 'VR' && (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <span className="text-neutral-400">Headset:</span>
              {vrStatus === 'presenting' && (
                <span className="text-cyan-300 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-cyan-400" />
                  Presenting (WebXR 6DoF)
                </span>
              )}
              {vrStatus === 'ready' && (
                <span className="text-emerald-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  Ready (WebXR 6DoF)
                </span>
              )}
              {vrStatus === 'checking' && (
                <span className="text-neutral-300">Probing WebXR...</span>
              )}
              {vrStatus === 'unsupported' && (
                <span className="text-amber-300">Desktop Simulation (No XR Headset)</span>
              )}
            </div>
            <button
              type="button"
              onClick={onToggleVrCollisionSnap}
              aria-pressed={vrCollisionSnap}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg border flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                vrCollisionSnap
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : 'border-white/15 text-neutral-300 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Floor Snap: {vrCollisionSnap ? 'ON' : 'OFF'}</span>
            </button>
            <button
              type="button"
              onClick={onTriggerVrSession}
              disabled={vrStatus === 'unsupported' || vrStatus === 'checking'}
              className={`min-h-[34px] px-3 py-1 rounded-lg font-bold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                vrStatus === 'ready' || vrStatus === 'presenting'
                  ? 'bg-[#26d0ce] hover:brightness-110 text-neutral-950 cursor-pointer'
                  : 'bg-white/10 text-neutral-400 cursor-not-allowed'
              }`}
            >
              {vrStatus === 'presenting' ? 'Exit VR Session' : 'Enter 1:1 VR'}
            </button>
          </div>
        )}

        {activeService === 'TOUR' && (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onToggleMeasureTape}
              aria-pressed={measureTapeActive}
              className={`min-h-[34px] px-3 py-1 rounded-lg border flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                measureTapeActive
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : 'border-white/15 text-neutral-300 hover:text-white'
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              <span>Measure {measureTapeActive ? '(ON)' : '(OFF)'}</span>
            </button>

            {measureTapeActive && (
              <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
                <span className="px-2 py-1 rounded bg-white/5 border border-white/10 text-cyan-300 tabular-nums">
                  {tourTelemetry?.measuredDistanceMeters != null
                    ? `${tourTelemetry.measuredDistanceMeters.toFixed(2)} m`
                    : tourTelemetry?.measurePointCount === 1
                    ? 'Pick 2nd point'
                    : 'Click 2 pts'}
                </span>
                {(tourTelemetry?.measurePointCount || 0) > 0 && (
                  <button
                    type="button"
                    onClick={onClearMeasureTape}
                    className="px-2 py-1 rounded border border-white/15 text-neutral-300 hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}

            <span className="px-2 py-1 rounded bg-white/5 border border-white/10 text-neutral-200 tabular-nums whitespace-nowrap shrink-0 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-cyan-300" />
              <span>
                {tourTelemetry ? `${tourTelemetry.compassDeg}° ${tourTelemetry.compassCardinal}` : '0° N'}
              </span>
            </span>

            {tourTelemetry && tourTelemetry.stations.length > 1 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {tourTelemetry.stations.slice(0, 4).map((st) => {
                  const active = st.id === tourTelemetry.stationId;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onSelectTourStation(st.id)}
                      className={`px-2 py-1 rounded border text-[11px] whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'border-white/10 text-neutral-400 hover:text-white'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeService === 'SPLAT' && (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <label
              htmlFor="viztr-splat-lod"
              className="text-neutral-300 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
              <span>SparkJS LoD:</span>
            </label>
            <select
              id="viztr-splat-lod"
              value={splatLodScale}
              onChange={(e) => onChangeSplatLodScale(Number(e.target.value))}
              className="min-h-[34px] bg-neutral-900 border border-white/20 rounded-lg px-2.5 py-1 text-cyan-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              <option value={2.0}>Ultra Scale (2.0x)</option>
              <option value={1.5}>Studio High (1.5x)</option>
              <option value={1.0}>Desktop Balanced (1.0x)</option>
              <option value={0.5}>Quest / Mobile (0.5x)</option>
              <option value={0.3}>Performance Low (0.3x)</option>
            </select>
            <button
              type="button"
              onClick={onTriggerSplatFlyIn}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-neutral-950 font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Dyno Fly-In</span>
            </button>
            {splatTelemetry && (
              <span className="text-neutral-300 tabular-nums whitespace-nowrap shrink-0">
                {typeof splatTelemetry.fps === 'number' && splatTelemetry.fps > 0
                  ? `${splatTelemetry.fps} FPS · `
                  : ''}
                {splatTelemetry.splatCount.toLocaleString('en-US')} splats · {splatTelemetry.tier}
              </span>
            )}
          </div>
        )}
      </div>

      {/* 5-ENGINE SWITCHER DOCK */}
      <nav
        aria-label="Spatial Engine Switcher"
        className="flex flex-wrap items-center justify-center p-1.5 rounded-2xl bg-neutral-950/90 backdrop-blur-2xl border border-white/15 shadow-2xl gap-1"
      >
        {SERVICE_TABS.map((tab) => {
          const Icon = TAB_ICONS[tab.id];
          const isSelected = activeService === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-engine-tab={tab.id}
              aria-pressed={isSelected}
              onClick={() => onSelectService(tab.id)}
              className={`min-h-[40px] flex items-center gap-2 px-3.5 py-2 rounded-xl font-mono text-xs uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                isSelected
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/70'
                  : 'text-neutral-300 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </footer>
  );
}
