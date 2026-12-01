'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { UploadCloud, RotateCcw, Sparkles, Sliders, Save, CheckCircle2 } from 'lucide-react';
import { VizSplatEngine, type GaussianSplatTuneOptions } from '@/lib/xr/gaussian-splat-engine';
import { serializeSplatScene } from '@/lib/splat/splat-config-serializer';
import { notifyEditorSave } from '@/lib/editor-sync';

export default function GaussianSplatEditorPage() {
  const params = useParams<{ projectId?: string; experienceId?: string }>();
  const projectId = params?.projectId || 'proj_smart_luxury_villa';
  const experienceId = params?.experienceId;

  const viewportRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const engineRef = useRef<VizSplatEngine | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('Initializing SparkJS 2.0…');
  const [splatCount, setSplatCount] = useState(0);
  const [sourceName, setSourceName] = useState('Nordic Pavilion (Built-in LoD)');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [tuning, setTuning] = useState<GaussianSplatTuneOptions>({
    splatScale: 1.0,
    pointCloudMode: false,
    antialiasing: 0.35,
    budget: 200000,
  });

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    let cancelled = false;
    let rafId: number | null = null;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let engine: VizSplatEngine | null = null;
    let resizeObserver: ResizeObserver | null = null;

    const init = async () => {
      try {
        setError(null);
        setStatus('Mounting Three.js + SparkJS 2.0 runtime…');

        const width = Math.max(container.clientWidth || 960, 1);
        const height = Math.max(container.clientHeight || 540, 1);

        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.06;
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.domElement.style.display = 'block';
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x090d16);

        const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 500);
        camera.position.set(0, 3.4, 9.8);
        cameraRef.current = camera;

        controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.07;
        controls.target.set(0, 1.8, 0);
        controls.update();
        controlsRef.current = controls;

        const grid = new THREE.GridHelper(28, 28, 0x38bdf8, 0x1e293b);
        grid.position.y = -0.02;
        scene.add(grid);

        const gl = renderer.getContext();
        const glRenderer = gl?.getParameter?.(gl.RENDERER) || '';
        const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(String(glRenderer));

        engine = new VizSplatEngine(renderer, isSoftwareGl, {
          onProgress: (pct) => {
            if (!cancelled) setStatus(`Decoding Gaussian splats (${pct}%)…`);
          },
        });
        engineRef.current = engine;
        scene.add(engine.rootGroup);

        await engine.setVisible(true);
        if (cancelled) return;

        setSplatCount(engine.splatCount);
        setReady(true);
        setStatus('SparkJS 2.0 Ready');

        if (typeof ResizeObserver !== 'undefined') {
          resizeObserver = new ResizeObserver(() => {
            if (!renderer || !camera) return;
            const w = Math.max(container.clientWidth || 1, 1);
            const h = Math.max(container.clientHeight || 1, 1);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          });
          resizeObserver.observe(container);
        }

        const tick = () => {
          if (cancelled || !renderer || !controls || !engine) return;
          controls.update();
          engine.tick(camera, false);
          renderer.render(scene, camera);
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to initialize SparkJS 2.0 editor');
          setStatus('Initialization failed');
        }
      }
    };

    init();

    return () => {
      cancelled = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      engine?.dispose();
      engineRef.current = null;
      controls?.dispose();
      controlsRef.current = null;
      cameraRef.current = null;
      if (renderer) {
        renderer.domElement.remove();
        renderer.dispose();
      }
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const updateTuning = useCallback((patch: Partial<GaussianSplatTuneOptions>) => {
    setTuning((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.applyTuning(next);
      return next;
    });
  }, []);

  const handleLoadLocalSplat = useCallback(async (file: File | null) => {
    if (!file || !engineRef.current) return;
    setError(null);
    setStatus(`Loading ${file.name}…`);

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const blobUrl = URL.createObjectURL(file);
    objectUrlRef.current = blobUrl;

    const result = await engineRef.current.loadSplatUrl(blobUrl, file.name);
    if (result.ok) {
      setSplatCount(result.splatCount);
      setSourceName(file.name);
      setStatus(`Loaded ${file.name} (${result.splatCount.toLocaleString()} splats)`);
    } else {
      setError(result.error || 'Unable to load Gaussian splat asset');
      setStatus('Load failed');
    }
  }, []);

  const handleResetView = useCallback(() => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(0, 3.4, 9.8);
    controlsRef.current.target.set(0, 1.8, 0);
    controlsRef.current.update();
    engineRef.current?.triggerFlyIn();
  }, []);

  const saveToVizTR = async () => {
    setSaving(true);
    setSavedNotice(false);
    try {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      const snapshotScene = {
        camera: {
          position: cam
            ? { x: cam.position.x, y: cam.position.y, z: cam.position.z }
            : { x: 0, y: 3.4, z: 9.8 },
          focalPoint: ctrl
            ? { x: ctrl.target.x, y: ctrl.target.y, z: ctrl.target.z }
            : { x: 0, y: 1.8, z: 0 },
          fov: cam?.fov ?? 52,
        },
        splatCount,
        sourceName,
      };

      const expId =
        experienceId ||
        new URLSearchParams(window.location.search).get('experienceId') ||
        undefined;

      const config = serializeSplatScene(snapshotScene, tuning, projectId, expId);

      const response = await fetch('/api/experience-configs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          experience_id: expId || '',
          config: config.splat,
          assets: config.assets,
          settings: {
            rendering: config.rendering,
            performance: config.performance,
            metadata: config.metadata,
          },
        }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({ error: 'Failed to save' }));
        throw new Error(body.error || `HTTP ${response.status}`);
      }

      setSavedNotice(true);
      setStatus('Saved to VizTR Experience Config');
      notifyEditorSave();
      window.setTimeout(() => setSavedNotice(false), 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to sync to VizTR Experience Config');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-white">
      <div className="px-4 sm:px-6 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-mono font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#dbfcff]" />
            VizSplat Studio Editor
          </h1>
          <p className="text-[10px] font-mono text-[#929BA4]">
            Unified SparkJS 2.0 + Three.js LoD Gaussian Splatting (.spz, .ply, .splat, .ksplat)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".spz,.ply,.splat,.ksplat,.sog"
            className="hidden"
            onChange={(e) => handleLoadLocalSplat(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 text-[10px] font-mono font-semibold text-white hover:bg-white/10 transition cursor-pointer"
          >
            <UploadCloud className="w-3.5 h-3.5 text-[#dbfcff]" />
            <span>Load .SPZ / .PLY</span>
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/5 text-[10px] font-mono text-[#c5ccd4] hover:text-white hover:bg-white/10 transition cursor-pointer"
            title="Reset camera and replay GPU fly-in"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset View</span>
          </button>
          <a
            href="https://localhost:3002/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#63D7E8]/40 bg-[#63D7E8]/10 text-[10px] font-mono font-semibold text-[#63D7E8] hover:bg-[#63D7E8]/20 transition"
          >
            <span>SuperSplat Sidecar (:3002) ↗</span>
          </a>
          <button
            type="button"
            disabled={saving}
            onClick={() => saveToVizTR()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#dbfcff]/40 bg-[#dbfcff]/15 text-[10px] font-mono font-semibold text-[#dbfcff] hover:bg-[#dbfcff]/25 transition cursor-pointer disabled:opacity-50"
          >
            {savedNotice ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving…' : savedNotice ? 'Saved' : 'Save to VizTR'}</span>
          </button>
          <div className="text-[10px] font-mono text-[#929BA4]">{status}</div>
        </div>
      </div>

      <div className="p-4 sm:p-6 space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-[11px] font-mono text-rose-300">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-white/10 bg-[#0d121d] overflow-hidden">
          <div className="h-[68vh] relative">
            <div ref={viewportRef} className="absolute inset-0 w-full h-full" />
            <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-lg bg-[#090d16]/85 border border-white/10 text-[10px] font-mono text-[#c5ccd4] pointer-events-none">
              {sourceName} · {splatCount.toLocaleString()} splats · SparkJS 2.0 LoD
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="rounded-xl border border-white/10 bg-[#0d121d] p-4 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono text-[#929BA4]">
              <span className="flex items-center gap-1.5">
                <Sliders className="w-3 h-3 text-[#dbfcff]" /> Splat Scale
              </span>
              <span className="text-white">{tuning.splatScale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.05"
              value={tuning.splatScale}
              onChange={(e) => updateTuning({ splatScale: parseFloat(e.target.value) })}
              className="w-full accent-[#dbfcff]"
            />
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0d121d] p-4 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono text-[#929BA4]">
              <span>LoD Splat Budget</span>
              <span className="text-white">{Math.round(tuning.budget / 1000)}K</span>
            </div>
            <input
              type="range"
              min="50000"
              max="500000"
              step="10000"
              value={tuning.budget}
              onChange={(e) => updateTuning({ budget: parseInt(e.target.value, 10) })}
              className="w-full accent-[#dbfcff]"
            />
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0d121d] p-4 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono text-[#929BA4]">
              <span>Antialiasing Kernel</span>
              <span className="text-white">{tuning.antialiasing.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="1.0"
              step="0.05"
              value={tuning.antialiasing}
              onChange={(e) => updateTuning({ antialiasing: parseFloat(e.target.value) })}
              className="w-full accent-[#dbfcff]"
            />
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0d121d] p-4 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-mono text-[#929BA4]">Runtime</div>
              <div className="text-xs font-mono text-white">
                {ready ? 'SparkJS 2.0 Active' : error ? 'Error' : 'Loading'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => updateTuning({ pointCloudMode: !tuning.pointCloudMode })}
              className={`px-3 py-1.5 rounded-lg border text-[10px] font-mono transition cursor-pointer ${
                tuning.pointCloudMode
                  ? 'border-[#dbfcff] bg-[#dbfcff]/20 text-[#dbfcff]'
                  : 'border-white/15 bg-white/5 text-[#c5ccd4] hover:text-white'
              }`}
            >
              {tuning.pointCloudMode ? 'Point Cloud ON' : 'Ellipsoid Splats'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}