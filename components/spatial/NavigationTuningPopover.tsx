'use client';

import React from 'react';
import { X } from 'lucide-react';
import {
  DEFAULT_SPATIAL_NAVIGATION_CONFIG,
  matchSpatialNavigationPreset,
  SPATIAL_NAVIGATION_PRESETS,
  type SpatialNavigationConfig,
} from '@/lib/xr/three-panorama-engine';

interface NavigationTuningPopoverProps {
  config: SpatialNavigationConfig;
  onChange: (next: SpatialNavigationConfig) => void;
  onClose: () => void;
  onCopied?: () => void;
  positionClassName?: string;
}

export function NavigationTuningPopover({
  config,
  onChange,
  onClose,
  onCopied,
  positionClassName = 'fixed bottom-20 right-5 z-40',
}: NavigationTuningPopoverProps) {
  const activePreset = matchSpatialNavigationPreset(config);

  return (
    <div
      className={`pointer-events-auto ${positionClassName} w-72 rounded-2xl bg-[#090d16]/95 backdrop-blur-xl border border-white/15 p-4 space-y-3 text-xs text-white shadow-2xl`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-mono font-bold text-[#dbfcff]">Navigation &amp; Reticle</span>
          {activePreset === 'custom' && (
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-zinc-300">
              Custom
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded hover:bg-white/10 text-zinc-400 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/40 border border-white/10">
        {(['matterport', 'snappy', 'cinematic'] as const).map((key) => {
          const preset = SPATIAL_NAVIGATION_PRESETS[key];
          const isActive = activePreset === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange({ ...preset.config })}
              className={`px-2 py-1.5 rounded-lg text-[10px] font-mono transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#38bdf8] text-[#090d16] font-bold'
                  : 'text-zinc-300 hover:bg-white/10'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-1">
        <div className="text-[10px] font-mono text-zinc-400">Reticle Color</div>
        <div className="flex items-center gap-2">
          {['#38bdf8', '#ffffff', '#f59e0b', '#10b981'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onChange({ ...config, reticleColor: c })}
              className={`w-5 h-5 rounded-full border cursor-pointer ${
                config.reticleColor.toLowerCase() === c
                  ? 'border-white ring-2 ring-[#38bdf8]/60'
                  : 'border-white/20'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
          <input
            type="color"
            value={config.reticleColor}
            onChange={(e) => onChange({ ...config, reticleColor: e.target.value })}
            className="w-6 h-5 bg-transparent border border-white/15 rounded cursor-pointer"
          />
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-[10px] font-mono text-zinc-400">
          <span>Reticle Size</span>
          <span>{config.reticleOuterRadius.toFixed(2)}m</span>
        </div>
        <input
          type="range"
          min={0.15}
          max={0.55}
          step={0.01}
          value={config.reticleOuterRadius}
          onChange={(e) => onChange({ ...config, reticleOuterRadius: Number(e.target.value) })}
          className="w-full accent-[#38bdf8]"
        />
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-[10px] font-mono text-zinc-400">
          <span>Reticle Opacity</span>
          <span>{Math.round(config.reticleOpacity * 100)}%</span>
        </div>
        <input
          type="range"
          min={0.2}
          max={1.0}
          step={0.05}
          value={config.reticleOpacity}
          onChange={(e) => onChange({ ...config, reticleOpacity: Number(e.target.value) })}
          className="w-full accent-[#38bdf8]"
        />
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-[10px] font-mono text-zinc-400">
          <span>Magnetic Snap Radius</span>
          <span>{config.snapRadiusMeters.toFixed(1)}m</span>
        </div>
        <input
          type="range"
          min={0.4}
          max={3.0}
          step={0.1}
          value={config.snapRadiusMeters}
          onChange={(e) => onChange({ ...config, snapRadiusMeters: Number(e.target.value) })}
          className="w-full accent-[#38bdf8]"
        />
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-[10px] font-mono text-zinc-400">
          <span>Parallax Dolly Speed</span>
          <span>{config.dollyDurationMs}ms</span>
        </div>
        <input
          type="range"
          min={250}
          max={1400}
          step={50}
          value={config.dollyDurationMs}
          onChange={(e) => onChange({ ...config, dollyDurationMs: Number(e.target.value) })}
          className="w-full accent-[#38bdf8]"
        />
      </div>

      <label className="flex items-center justify-between text-[11px] font-mono text-zinc-300 cursor-pointer">
        <span>Directional Chevron</span>
        <input
          type="checkbox"
          checked={config.showChevron}
          onChange={(e) => onChange({ ...config, showChevron: e.target.checked })}
          className="accent-[#38bdf8]"
        />
      </label>

      <label className="flex items-center justify-between text-[11px] font-mono text-zinc-300 cursor-pointer">
        <span>Click-Anywhere-to-Walk</span>
        <input
          type="checkbox"
          checked={config.clickAnywhereWalk}
          onChange={(e) => onChange({ ...config, clickAnywhereWalk: e.target.checked })}
          className="accent-[#38bdf8]"
        />
      </label>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(JSON.stringify(config, null, 2));
            onCopied?.();
          }}
          className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#38bdf8] text-[#090d16] text-[11px] font-mono font-bold cursor-pointer"
        >
          Copy Config
        </button>
        <button
          type="button"
          onClick={() => onChange({ ...DEFAULT_SPATIAL_NAVIGATION_CONFIG })}
          className="px-2.5 py-1.5 rounded-lg bg-white/10 text-zinc-200 text-[11px] font-mono cursor-pointer"
        >
          Reset
        </button>
      </div>
    </div>
  );
}
