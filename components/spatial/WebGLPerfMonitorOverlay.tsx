'use client';

import React, { useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Cpu,
  HardDrive,
  Layers,
  X,
} from 'lucide-react';
import { formatBytesCompact } from '@/lib/xr/webgl-perf-monitor';
import type { SpatialServiceType, WebGLPerfSnapshot } from '@/lib/xr/universal-state';

export interface EngineSessionMemoryRecord {
  service: SpatialServiceType;
  lastGpuBytes: number;
  peakGpuBytes: number;
  textureBytes: number;
  geometryBytes: number;
  lastFps: number;
}

interface WebGLPerfOverlayProps {
  activeService: SpatialServiceType;
  perf: WebGLPerfSnapshot | null;
  onOpenMemoryMonitor: () => void;
}

function getFpsColorClass(fps: number): string {
  if (fps >= 50) return 'text-emerald-400';
  if (fps >= 30) return 'text-amber-300';
  return 'text-rose-400';
}

function getFrameBarColor(ms: number, isSoftwareGl: boolean): string {
  const warnThreshold = isSoftwareGl ? 75 : 22.2;
  const critThreshold = isSoftwareGl ? 120 : 33.3;
  if (ms >= critThreshold) return '#fb7185'; // rose-400
  if (ms >= warnThreshold) return '#fbbf24'; // amber-400
  return '#22d3ee'; // cyan-400
}

/**
 * Compact viewport overlay visualizing live FPS, frame-time delta sparkline, and performance drops
 * fed directly from the active Three.js render loop.
 */
export function WebGLPerfOverlay({
  activeService,
  perf,
  onOpenMemoryMonitor,
}: WebGLPerfOverlayProps) {
  const [expanded, setExpanded] = useState(true);

  const fps = perf?.fps ?? 0;
  const frameMs = perf?.frameTimeMs ?? 0;
  const avgMs = perf?.avgFrameTimeMs ?? 0;
  const worstMs = perf?.worstFrameTimeMs ?? 0;
  const drops = perf?.dropCount ?? 0;
  const history = perf?.frameHistoryMs ?? [];
  const totalGpu = perf ? formatBytesCompact(perf.totalGpuBytes) : '—';
  const isSoft = perf?.isSoftwareGl ?? false;

  const svgWidth = 200;
  const svgHeight = 34;
  const maxChartMs = Math.max(40, isSoft ? 120 : 50, ...history);
  const budget60Y = svgHeight - (16.67 / maxChartMs) * svgHeight;
  const budget30Y = svgHeight - (33.33 / maxChartMs) * svgHeight;

  return (
    <div
      data-testid="webgl-perf-overlay"
      className="absolute top-16 left-4 sm:left-6 z-25 w-[228px] max-w-[calc(100vw-2rem)] rounded-xl bg-black/75 backdrop-blur-xl border border-white/15 shadow-2xl font-mono text-[11px] pointer-events-auto"
    >
      {/* Compact Header Strip */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <Activity className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span
            data-testid="perf-fps-value"
            className={`font-bold tabular-nums ${perf ? getFpsColorClass(fps) : 'text-neutral-400'}`}
          >
            {perf ? `${fps} FPS` : '-- FPS'}
          </span>
          <span className="text-neutral-500">·</span>
          <span data-testid="perf-frametime-value" className="text-neutral-200 tabular-nums">
            {perf ? `${frameMs.toFixed(1)}ms` : '--'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenMemoryMonitor}
            data-testid="open-memory-monitor-btn"
            title="Open WebGL Memory Monitor"
            className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-400/50 text-[10px] text-cyan-300 tabular-nums cursor-pointer transition-colors"
          >
            {totalGpu}
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? 'Collapse frame monitor' : 'Expand frame monitor'}
            className="p-0.5 rounded text-neutral-400 hover:text-white cursor-pointer"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Expandable Frame-Time Drop Visualizer */}
      {expanded && (
        <div className="px-2.5 pb-2.5 pt-1 border-t border-white/10 space-y-2">
          <div className="relative rounded-lg bg-[#05070c] border border-white/10 p-1.5 overflow-hidden">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-[34px] block"
              role="img"
              aria-label={`Frame time sparkline for ${activeService}`}
            >
              {/* 60 FPS (16.6ms) & 30 FPS (33.3ms) budget reference lines */}
              <line
                x1={0}
                y1={Math.max(1, budget60Y)}
                x2={svgWidth}
                y2={Math.max(1, budget60Y)}
                stroke="rgba(52, 211, 153, 0.3)"
                strokeWidth="0.75"
                strokeDasharray="3 3"
              />
              <line
                x1={0}
                y1={Math.max(1, budget30Y)}
                x2={svgWidth}
                y2={Math.max(1, budget30Y)}
                stroke="rgba(251, 191, 36, 0.35)"
                strokeWidth="0.75"
                strokeDasharray="3 3"
              />

              {history.map((ms, idx) => {
                const barSlot = svgWidth / 40;
                const barWidth = Math.max(2.2, barSlot - 1.2);
                const x = (40 - history.length + idx) * barSlot;
                const barHeight = Math.max(2, Math.min(svgHeight, (ms / maxChartMs) * svgHeight));
                const y = svgHeight - barHeight;
                return (
                  <rect
                    key={idx}
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={0.8}
                    fill={getFrameBarColor(ms, isSoft)}
                    opacity={0.9}
                  />
                );
              })}
            </svg>
            <div className="flex items-center justify-between text-[9px] text-neutral-400 mt-1 tabular-nums">
              <span>avg {perf ? `${avgMs.toFixed(1)}ms` : '--'}</span>
              <span>peak {perf ? `${worstMs.toFixed(1)}ms` : '--'}</span>
              <span className={drops > 0 ? 'text-amber-300' : 'text-emerald-400'}>
                {drops} {drops === 1 ? 'drop' : 'drops'}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-[10px] text-neutral-400 tabular-nums">
            <span>
              Tex {perf ? formatBytesCompact(perf.textureBytes) : '--'} ({perf?.textures ?? 0})
            </span>
            <span>
              Geo {perf ? formatBytesCompact(perf.geometryBytes) : '--'} ({perf?.geometries ?? 0})
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

interface WebGLMemoryMonitorDrawerProps {
  activeService: SpatialServiceType;
  perf: WebGLPerfSnapshot | null;
  engineHistory: Record<string, EngineSessionMemoryRecord>;
  onClose: () => void;
}

/**
 * Full WebGL Memory Usage & Performance Diagnostics Drawer inside UniversalSpatialDashboard.
 */
export function WebGLMemoryMonitorDrawer({
  activeService,
  perf,
  engineHistory,
  onClose,
}: WebGLMemoryMonitorDrawerProps) {
  const texBytes = perf?.textureBytes ?? 0;
  const geoBytes = perf?.geometryBytes ?? 0;
  const totalGpu = Math.max(1, texBytes + geoBytes);
  const texPct = perf ? Math.round((texBytes / totalGpu) * 100) : 0;
  const geoPct = perf ? Math.max(0, 100 - texPct) : 0;

  const jsUsed = perf?.jsHeapBytes;
  const jsLimit = perf?.jsHeapLimitBytes;
  const jsPct =
    jsUsed && jsLimit && jsLimit > 0 ? Math.min(100, Math.round((jsUsed / jsLimit) * 100)) : null;

  const historyList = Object.values(engineHistory);

  return (
    <aside
      data-testid="webgl-memory-monitor-drawer"
      className="absolute top-16 right-4 sm:right-6 bottom-28 w-[92vw] max-w-md rounded-2xl bg-neutral-950/95 backdrop-blur-2xl border border-white/15 shadow-2xl z-40 flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
        <div>
          <h4 className="text-xs font-mono tracking-widest text-cyan-300 uppercase flex items-center gap-2">
            <Cpu className="w-3.5 h-3.5" />
            <span>WebGL Memory &amp; Perf Monitor</span>
          </h4>
          <p className="text-[11px] text-neutral-400">
            Live GPU texture, geometry heap &amp; frame-budget diagnostics
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close WebGL Memory Monitor"
          className="text-neutral-400 hover:text-white p-1.5 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 font-mono text-xs">
        {/* 1. GPU VRAM Allocation Overview */}
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider text-neutral-400">
              Active GPU Resource Heap ({activeService})
            </span>
            <span
              data-testid="monitor-total-gpu"
              className="text-sm font-bold text-cyan-300 tabular-nums"
            >
              {perf ? formatBytesCompact(perf.totalGpuBytes) : 'Sampling...'}
            </span>
          </div>

          {/* Stacked Texture vs Geometry Heap Bar */}
          <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden flex">
            <div
              className="h-full bg-cyan-400 transition-all duration-300"
              style={{ width: `${texPct}%` }}
              title={`Textures: ${texPct}%`}
            />
            <div
              className="h-full bg-amber-400 transition-all duration-300"
              style={{ width: `${geoPct}%` }}
              title={`Geometries: ${geoPct}%`}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="rounded-lg bg-black/45 border border-white/10 p-2.5 space-y-1">
              <div className="flex items-center justify-between text-[10px] text-neutral-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-cyan-400" />
                  Textures
                </span>
                <span>{texPct}%</span>
              </div>
              <div data-testid="monitor-texture-bytes" className="text-sm font-bold text-white tabular-nums">
                {perf ? formatBytesCompact(perf.textureBytes) : '--'}
              </div>
              <div className="text-[10px] text-neutral-400 tabular-nums">
                {perf?.textures ?? 0} bound GPU textures
              </div>
            </div>

            <div className="rounded-lg bg-black/45 border border-white/10 p-2.5 space-y-1">
              <div className="flex items-center justify-between text-[10px] text-neutral-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  Geometry Heap
                </span>
                <span>{geoPct}%</span>
              </div>
              <div data-testid="monitor-geometry-bytes" className="text-sm font-bold text-white tabular-nums">
                {perf ? formatBytesCompact(perf.geometryBytes) : '--'}
              </div>
              <div className="text-[10px] text-neutral-400 tabular-nums">
                {perf?.geometries ?? 0} buffer geometries
              </div>
            </div>
          </div>
        </div>

        {/* 2. Render Loop & Pipeline Budget */}
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider text-neutral-400">
              Render Loop &amp; Draw Pipeline
            </span>
            <span className={perf ? getFpsColorClass(perf.fps) : 'text-neutral-400'}>
              {perf ? `${perf.fps} FPS · ${perf.avgFrameTimeMs.toFixed(1)}ms avg` : '--'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-black/45 border border-white/10 p-2">
              <div className="text-[10px] text-neutral-400">Draw Calls</div>
              <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                {perf?.drawCalls ?? 0}
              </div>
            </div>
            <div className="rounded-lg bg-black/45 border border-white/10 p-2">
              <div className="text-[10px] text-neutral-400">Triangles</div>
              <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                {(perf?.triangles ?? 0).toLocaleString('en-US')}
              </div>
            </div>
            <div className="rounded-lg bg-black/45 border border-white/10 p-2">
              <div className="text-[10px] text-neutral-400">Programs</div>
              <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                {perf?.programs ?? 0}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/10 text-neutral-300 tabular-nums">
            <span>Worst Frame Spike: {perf ? `${perf.worstFrameTimeMs.toFixed(1)}ms` : '--'}</span>
            <span className={perf && perf.dropCount > 0 ? 'text-amber-300' : 'text-emerald-400'}>
              Drops: {perf?.dropCount ?? 0}
            </span>
          </div>
          {perf && perf.points > 0 && (
            <div className="flex items-center justify-between text-[11px] text-cyan-300 tabular-nums">
              <span>Rendered Splat / Point Primitives</span>
              <span>{perf.points.toLocaleString('en-US')}</span>
            </div>
          )}
        </div>

        {/* 3. Browser JS Heap (Chromium Performance Memory API) */}
        {jsUsed != null && jsLimit != null && (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-neutral-400 uppercase tracking-wider flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-cyan-300" />
                JS Heap Allocation
              </span>
              <span className="text-white tabular-nums">
                {formatBytesCompact(jsUsed)} / {formatBytesCompact(jsLimit)} ({jsPct}%)
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${jsPct ?? 0}%` }}
              />
            </div>
          </div>
        )}

        {/* 4. Session Per-Engine Heap Audit */}
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-neutral-400 uppercase tracking-wider">
            <span className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-cyan-300" />
              Session Engine Heap Audit
            </span>
            <span>Single-Context Dispose</span>
          </div>

          {historyList.length === 0 ? (
            <p className="text-[11px] text-neutral-400">
              Awaiting first render-loop sample from {activeService}...
            </p>
          ) : (
            <div className="space-y-1.5">
              {historyList.map((rec) => {
                const isCurrent = rec.service === activeService;
                return (
                  <div
                    key={rec.service}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-[11px] tabular-nums ${
                      isCurrent
                        ? 'bg-cyan-500/10 border-cyan-400/50 text-white'
                        : 'bg-black/35 border-white/10 text-neutral-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-cyan-300 w-12">{rec.service}</span>
                      <span className="text-neutral-400">{rec.lastFps} FPS</span>
                    </div>
                    <div className="text-right">
                      <span className="text-white">{formatBytesCompact(rec.lastGpuBytes)}</span>
                      <span className="text-neutral-500 ml-1.5">
                        (peak {formatBytesCompact(rec.peakGpuBytes)})
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
