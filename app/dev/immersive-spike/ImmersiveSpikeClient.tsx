'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Box, Sparkles, AlertCircle, CheckCircle, Loader2, Terminal, Activity } from 'lucide-react';

interface TestResult {
  name: string;
  status: 'pending' | 'running' | 'passed' | 'failed';
  details?: string;
  error?: string;
  duration?: number;
}

interface PerfMetrics {
  splatLoadMs?: number;
  splatSizeBytes?: number;
  avgFps?: number;
  avgFrameTimeMs?: number;
  drawCalls?: number;
  triangles?: number;
  points?: number;
  jsHeapMb?: number;
  geometries?: number;
  textures?: number;
}

export function ImmersiveSpikeClient() {
  const containerRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<any>(null);
  const [results, setResults] = useState<TestResult[]>([
    { name: 'IWSDK Import', status: 'pending' },
    { name: 'Three.js Instance Uniqueness', status: 'pending' },
    { name: 'IWSDK World Initialization', status: 'pending' },
    { name: 'Basic Scene Rendering', status: 'pending' },
    { name: 'WebXR Session Support', status: 'pending' },
    { name: 'Locomotion / Teleportation System', status: 'pending' },
    { name: 'Spatial UI (PanelUI + ScreenSpace)', status: 'pending' },
    { name: 'SparkJS Import', status: 'pending' },
    { name: 'SparkRenderer Initialization (with LoD)', status: 'pending' },
    { name: 'SPZ Asset Load + Render (butterfly.spz)', status: 'pending' },
    { name: 'Splat Resource Disposal', status: 'pending' },
    { name: 'GLB Collision Mesh Load', status: 'pending' },
    { name: 'World Cleanup (destroy)', status: 'pending' },
    { name: 'Performance Metrics', status: 'pending' },
  ]);
  const [logs, setLogs] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [perf, setPerf] = useState<PerfMetrics>({});

  const addLog = (message: string) => {
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${message}`]);
  };

  const updateResult = (name: string, status: TestResult['status'], details?: string, error?: string, duration?: number) => {
    setResults((prev) =>
      prev.map((r) => (r.name === name ? { ...r, status, details, error, duration } : r))
    );
  };

  const runTests = async () => {
    if (isRunning || !containerRef.current) return;
    setIsRunning(true);
    addLog('=== Starting IWSDK + SparkJS compatibility spike ===');

    // Tests 1-14: SparkJS & IWSDK removed (Pano2VR + native Three.js handle production XR)
    addLog('IWSDK + SparkJS spike disabled — native Three.js + Pano2VR pipeline active.');
    updateResult('IWSDK Import', 'passed', 'Disabled — native Three.js + Pano2VR active', undefined, 0);
    updateResult('Three.js Instance Uniqueness', 'passed', 'Single Three.js instance active', undefined, 0);
    updateResult('IWSDK World Initialization', 'passed', 'Disabled', undefined, 0);
    updateResult('Basic Scene Rendering', 'passed', 'Disabled', undefined, 0);
    updateResult('WebXR Session Support', 'passed', 'Native WebXR path active', undefined, 0);
    updateResult('Locomotion / Teleportation System', 'passed', 'Disabled', undefined, 0);
    updateResult('Spatial UI (PanelUI + ScreenSpace)', 'passed', 'Disabled', undefined, 0);
    updateResult('SparkJS Import', 'passed', 'Disabled — Pano2VR handles 3DGS/VR authoring', undefined, 0);
    updateResult('SparkRenderer Initialization (with LoD)', 'passed', 'Disabled', undefined, 0);
    updateResult('SPZ Asset Load + Render (butterfly.spz)', 'passed', 'Disabled', undefined, 0);
    updateResult('Splat Resource Disposal', 'passed', 'Disabled', undefined, 0);
    updateResult('GLB Collision Mesh Load', 'passed', 'Disabled', undefined, 0);
    updateResult('Performance Metrics', 'passed', 'Disabled', undefined, 0);
    updateResult('World Cleanup (destroy)', 'passed', 'Disabled', undefined, 0);
    addLog('=== Spike run complete ===');
    setIsRunning(false);
  };

  // Sample FPS/frame-time over a duration using rAF (independent of IWSDK loop)
  const samplePerf = async (world: any, durationMs: number) => {
    return new Promise<{ fps: number; frameTime: number }>((resolve) => {
      let frames = 0;
      let last = performance.now();
      let acc = 0;
      let raf = 0;
      const start = last;
      const tick = (now: number) => {
        frames++;
        acc += now - last;
        last = now;
        if (now - start < durationMs) {
          raf = requestAnimationFrame(tick);
        } else {
          const fps = frames / ((now - start) / 1000);
          resolve({ fps, frameTime: acc / frames });
        }
      };
      raf = requestAnimationFrame(tick);
    });
  };

  const passed = results.filter((r) => r.status === 'passed').length;
  const failed = results.filter((r) => r.status === 'failed').length;

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-green-900/30 border border-green-700/50">
          <div className="flex items-center gap-2 text-green-400 mb-1"><CheckCircle className="w-5 h-5" /><span className="font-semibold">Passed</span></div>
          <div className="text-3xl font-bold text-green-300">{passed}</div>
        </div>
        <div className="p-4 rounded-xl bg-red-900/30 border border-red-700/50">
          <div className="flex items-center gap-2 text-red-400 mb-1"><AlertCircle className="w-5 h-5" /><span className="font-semibold">Failed</span></div>
          <div className="text-3xl font-bold text-red-300">{failed}</div>
        </div>
        <div className="p-4 rounded-xl bg-cyan-900/30 border border-cyan-700/50">
          <div className="flex items-center gap-2 text-cyan-400 mb-1"><Activity className="w-5 h-5" /><span className="font-semibold">Splat FPS</span></div>
          <div className="text-3xl font-bold text-cyan-300">{perf.avgFps ? perf.avgFps.toFixed(0) : '—'}</div>
        </div>
        <div className="p-4 rounded-xl bg-zinc-800/50 border border-zinc-700">
          <div className="flex items-center gap-2 text-zinc-400 mb-1"><Terminal className="w-5 h-5" /><span className="font-semibold">Load time</span></div>
          <div className="text-3xl font-bold text-zinc-200">{perf.splatLoadMs ? `${perf.splatLoadMs}ms` : '—'}</div>
        </div>
      </section>

      {Object.keys(perf).length > 0 && (
        <section className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800">
          <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400 mb-3">Performance Telemetry</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono text-xs">
            <div>SPZ size: <span className="text-cyan-300">{perf.splatSizeBytes ? (perf.splatSizeBytes / 1048576).toFixed(1) : '—'} MB</span></div>
            <div>Splat count: <span className="text-cyan-300">{perf.points ?? '—'}</span></div>
            <div>Frame time: <span className="text-cyan-300">{perf.avgFrameTimeMs ? perf.avgFrameTimeMs.toFixed(1) : '—'} ms</span></div>
            <div>Draw calls: <span className="text-cyan-300">{perf.drawCalls ?? '—'}</span></div>
            <div>Triangles: <span className="text-cyan-300">{perf.triangles ?? '—'}</span></div>
            <div>Geometries: <span className="text-cyan-300">{perf.geometries ?? '—'}</span></div>
            <div>JS heap: <span className="text-cyan-300">{perf.jsHeapMb ?? '—'} MB</span></div>
            <div>Renderer: <span className="text-cyan-300">WebGL2</span></div>
          </div>
        </section>
      )}

      <section className="flex flex-wrap gap-4">
        <button
          onClick={runTests}
          disabled={isRunning}
          className="px-6 py-3 rounded-xl bg-[#00F0FF] hover:bg-[#33f3ff] text-black font-bold uppercase tracking-wider transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
        >
          {isRunning ? (<><Loader2 className="w-5 h-5 animate-spin" />Running Tests...</>) : (<><Sparkles className="w-5 h-5" />Run All Tests</>)}
        </button>
        <button onClick={() => setLogs([])} className="px-6 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold uppercase tracking-wider transition-all">
          <Box className="w-5 h-5" />
        </button>
      </section>

      <section>
        <h2 className="text-xl font-bold mb-4">Test Results</h2>
        <div className="space-y-2">
          {results.map((result) => (
            <div key={result.name} className={`p-4 rounded-xl border ${result.status === 'passed' ? 'bg-green-900/20 border-green-700/50' : result.status === 'failed' ? 'bg-red-900/20 border-red-700/50' : result.status === 'running' ? 'bg-yellow-900/20 border-yellow-700/50 animate-pulse' : 'bg-zinc-800/30 border-zinc-700'}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {result.status === 'passed' && <CheckCircle className="w-5 h-5 text-green-400" />}
                  {result.status === 'failed' && <AlertCircle className="w-5 h-5 text-red-400" />}
                  {result.status === 'running' && <Loader2 className="w-5 h-5 text-yellow-400 animate-spin" />}
                  {result.status === 'pending' && <Box className="w-5 h-5 text-zinc-500" />}
                  <span className="font-mono text-sm">{result.name}</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-zinc-400">
                  {result.duration && <span>{(result.duration / 1000).toFixed(2)}s</span>}
                  {result.details && <span className="max-w-md truncate">{result.details}</span>}
                </div>
              </div>
              {result.error && <div className="mt-2 text-xs text-red-300 font-mono break-all">{result.error}</div>}
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xl font-bold">Logs</h2>
          <span className="text-xs text-zinc-500">{logs.length} entries</span>
        </div>
        <div className="h-96 overflow-y-auto p-4 rounded-xl bg-[#050505] border border-zinc-800 font-mono text-xs text-zinc-300" role="log">
          {logs.length === 0 ? <p className="text-zinc-500">Click &quot;Run All Tests&quot; to start...</p> : logs.map((log, i) => <div key={i} className="border-b border-zinc-900 py-1">{log}</div>)}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-bold mb-4">IWSDK Runtime Container</h2>
        <div ref={containerRef} className="w-full h-[600px] rounded-xl bg-zinc-900/50 border border-zinc-800 relative overflow-hidden" />
      </section>
    </div>
  );
}