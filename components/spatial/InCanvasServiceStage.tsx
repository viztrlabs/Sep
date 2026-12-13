'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import * as THREE from 'three';
import { ArrowLeft, Camera, Headset, QrCode, RotateCw, Smartphone } from 'lucide-react';
import { resolveSpatialAssetUrl } from '@/lib/xr/resolve-spatial-asset-url';

const SplatViewport = dynamic(() => import('@/components/spatial/SplatViewport'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[#090d16] text-xs font-mono text-[#38bdf8]">
      Loading VizSplat Gaussian Splat Engine...
    </div>
  ),
});

export type ActiveSpatialService = 'virtual-tour' | 'webxr' | 'webar' | 'vr' | 'vizsplat';

interface InCanvasServiceStageProps {
  service: Exclude<ActiveSpatialService, 'virtual-tour'>;
  projectTitle: string;
  slug: string;
  glbUrl?: string;
  mobileGlbUrl?: string;
  usdzUrl?: string;
  splatUrl?: string;
  onBackToTour: () => void;
}

export function InCanvasServiceStage({
  service,
  projectTitle,
  slug,
  glbUrl,
  mobileGlbUrl,
  splatUrl,
  onBackToTour,
}: InCanvasServiceStageProps) {
  const glbContainerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [arScale, setArScale] = useState<'1:1' | '1:50' | '1:100'>('1:50');
  const [cameraActive, setCameraActive] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [vrStatus, setVrStatus] = useState<string>('Stereoscopic Desktop VR Preview');

  const resolvedGlb = resolveSpatialAssetUrl(
    (service === 'webar' ? mobileGlbUrl || glbUrl : glbUrl) ||
      '/hosted-spatial/azure-sky-villa/spatial_bundle/v2/models/node21.glb'
  );
  const resolvedSplat = resolveSpatialAssetUrl(
    splatUrl || '/hosted-spatial/azure-sky-villa/vizsplat/v3/node22.splat'
  );

  // Inline Three.js GLB Stage for WebXR & WebAR
  useEffect(() => {
    if (service !== 'webxr' && service !== 'webar') return;
    const container = glbContainerRef.current;
    if (!container) return;

    let disposed = false;
    let raf = 0;
    const w = Math.max(container.clientWidth || 800, 1);
    const h = Math.max(container.clientHeight || 540, 1);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 200);
    camera.position.set(5, 3.5, 6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xdbfcff, 0x18181b, 1.35);
    const dir = new THREE.DirectionalLight(0xffffff, 1.6);
    dir.position.set(6, 10, 6);
    scene.add(hemi, dir);

    let modelRoot: THREE.Group | null = null;
    let controls: { update: () => void; dispose: () => void } | null = null;

    void (async () => {
      try {
        const [{ OrbitControls }, { GLTFLoader }, { DRACOLoader }] = await Promise.all([
          import('three/examples/jsm/controls/OrbitControls.js'),
          import('three/examples/jsm/loaders/GLTFLoader.js'),
          import('three/examples/jsm/loaders/DRACOLoader.js'),
        ]);
        if (disposed) return;

        const orbit = new OrbitControls(camera, renderer.domElement);
        orbit.enableDamping = true;
        orbit.autoRotate = autoRotate;
        orbit.autoRotateSpeed = 1.1;
        controls = orbit;

        const loader = new GLTFLoader();
        const draco = new DRACOLoader();
        draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
        loader.setDRACOLoader(draco);

        const gltf = await loader.loadAsync(resolvedGlb);
        if (disposed) {
          draco.dispose();
          return;
        }
        modelRoot = gltf.scene;
        const box = new THREE.Box3().setFromObject(modelRoot);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scaleFactor = 4.2 / maxDim;
        modelRoot.scale.setScalar(scaleFactor);
        modelRoot.position.sub(center.multiplyScalar(scaleFactor));
        scene.add(modelRoot);
        draco.dispose();
      } catch (err) {
        console.info('[InCanvasServiceStage] Fallback geometry stage:', err);
      }
    })();

    const onResize = () => {
      if (disposed || !container) return;
      const nw = Math.max(container.clientWidth || 800, 1);
      const nh = Math.max(container.clientHeight || 540, 1);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    const tick = () => {
      if (disposed) return;
      raf = requestAnimationFrame(tick);
      controls?.update();
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      controls?.dispose();
      renderer.dispose();
    };
  }, [service, resolvedGlb, autoRotate]);

  // Live AR Camera Passthrough
  useEffect(() => {
    if (!cameraActive || service !== 'webar') return;
    let stream: MediaStream | null = null;
    void navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'environment' } })
      .then((s) => {
        stream = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch(() => setCameraActive(false));

    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [cameraActive, service]);

  const handleLaunchImmersiveVr = async () => {
    const xr = (navigator as unknown as { xr?: { isSessionSupported?: (m: string) => Promise<boolean> } }).xr;
    if (!xr?.isSessionSupported) {
      setVrStatus('Desktop Stereoscopic Preview (No WebXR HMD detected)');
      return;
    }
    const ok = await xr.isSessionSupported('immersive-vr').catch(() => false);
    setVrStatus(
      ok
        ? 'WebXR Headset Ready — Launching Immersive VR...'
        : 'Desktop Stereoscopic Preview (Connect Quest / Vision Pro for 6DoF)'
    );
  };

  return (
    <div className="relative w-full h-full bg-[#090d16] text-white overflow-hidden">
      {/* Top-Left Back to 360° Tour Pill */}
      <button
        type="button"
        onClick={onBackToTour}
        data-hud-interactive="true"
        className="absolute top-16 left-4 sm:left-5 z-30 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#090d16]/85 backdrop-blur-xl border border-[#38bdf8]/50 hover:border-[#38bdf8] text-xs font-mono text-[#dbfcff] shadow-lg cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5 text-[#38bdf8]" />
        Back to 360° Tour
      </button>

      {service === 'vizsplat' && (
        <SplatViewport
          title={`${projectTitle} — VizSplat`}
          splatUrl={resolvedSplat}
          hideInternalDock
        />
      )}

      {(service === 'webxr' || service === 'webar') && (
        <div className="relative w-full h-full">
          {service === 'webar' && cameraActive && (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover opacity-80"
            />
          )}
          <div ref={glbContainerRef} className="relative z-10 w-full h-full" />

          {/* Stage Controls */}
          <div
            data-hud-interactive="true"
            className="absolute top-16 right-4 sm:right-5 z-30 flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg backdrop-blur-xl border text-[11px] font-mono cursor-pointer ${
                autoRotate
                  ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#dbfcff]'
                  : 'bg-[#090d16]/80 border-white/15 text-zinc-300'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              Orbit
            </button>

            {service === 'webar' && (
              <>
                {(['1:1', '1:50', '1:100'] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setArScale(sc)}
                    className={`px-2.5 py-1.5 rounded-lg backdrop-blur-xl border text-[11px] font-mono cursor-pointer ${
                      arScale === sc
                        ? 'bg-[#38bdf8] text-[#090d16] border-[#38bdf8] font-bold'
                        : 'bg-[#090d16]/80 border-white/15 text-zinc-300'
                    }`}
                  >
                    {sc}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCameraActive((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg backdrop-blur-xl border text-[11px] font-mono cursor-pointer ${
                    cameraActive
                      ? 'bg-[#38bdf8] text-[#090d16] border-[#38bdf8] font-bold'
                      : 'bg-[#090d16]/80 border-white/15 text-zinc-200'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  AR Camera
                </button>
                <button
                  type="button"
                  onClick={() => setShowQr(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#38bdf8] text-[#090d16] text-[11px] font-mono font-bold cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Launch AR on Phone
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {service === 'vr' && (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-b from-[#090d16] to-[#111827]">
          <div className="max-w-2xl w-full rounded-2xl border border-[#38bdf8]/40 bg-[#090d16]/90 p-6 space-y-5 text-center shadow-2xl">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#38bdf8]/15 border border-[#38bdf8]/50 flex items-center justify-center text-[#38bdf8]">
              <Headset className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-display font-bold text-white">
                {projectTitle} — Virtual Reality Mode
              </h3>
              <p className="text-xs font-mono text-[#38bdf8]">{vrStatus}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-black/50 border border-white/10">
              <div className="aspect-video rounded-lg bg-[#121826] border border-white/10 flex items-center justify-center text-[11px] font-mono text-zinc-400">
                Left Eye Viewport (6DoF)
              </div>
              <div className="aspect-video rounded-lg bg-[#121826] border border-white/10 flex items-center justify-center text-[11px] font-mono text-zinc-400">
                Right Eye Viewport (6DoF)
              </div>
            </div>
            <button
              type="button"
              onClick={handleLaunchImmersiveVr}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#38bdf8] text-[#090d16] text-xs font-mono font-bold cursor-pointer"
            >
              <Headset className="w-4 h-4" />
              Enter Headset Session
            </button>
          </div>
        </div>
      )}

      {showQr && (
        <div
          onClick={() => setShowQr(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#090d16] border border-white/15 p-6 text-center space-y-4"
          >
            <QrCode className="w-16 h-16 mx-auto text-[#38bdf8]" />
            <div className="text-sm font-display font-bold text-white">
              Open Tabletop AR on Mobile
            </div>
            <p className="text-xs font-mono text-zinc-400">
              Point your iPhone or Android camera to{' '}
              <span className="text-[#dbfcff]">/xr-world/webar?slug={slug}</span>
            </p>
            <button
              type="button"
              onClick={() => setShowQr(false)}
              className="px-4 py-2 rounded-lg bg-[#38bdf8] text-[#090d16] text-xs font-mono font-bold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
