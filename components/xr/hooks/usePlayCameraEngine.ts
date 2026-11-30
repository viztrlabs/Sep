'use client';

import { useState, useEffect, useRef, useCallback, RefObject } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Unified Three.js / SPHR WebXR Spatial Engine Hook
 *
 * Replaces the legacy PlayCanvas runtime in XRViewer / PlayCameraSceneRenderer
 * with the consolidated Three.js WebGLRenderer + GLTFLoader + 360° sphere +
 * native WebXR session pipeline while preserving the exact hook contract.
 */

interface PlayCameraEngineState {
  app: THREE.WebGLRenderer | null;
  scene: THREE.Scene | null;
  camera: THREE.PerspectiveCamera | null;
  isInitialized: boolean;
  isXRAvailable: boolean;
  xrMode: 'none' | 'vr' | 'ar';
  error: string | null;
}

interface PlayCameraEngineActions {
  initEngine: () => Promise<void>;
  startVR: () => Promise<void>;
  startAR: () => Promise<void>;
  endXR: () => Promise<void>;
  destroy: () => void;
  loadPanorama: (imageUrl: string) => Promise<void>;
  loadModel: (modelUrl: string) => Promise<THREE.Object3D | null>;
  startAnimationLoop: () => void;
}

export interface UsePlayCameraEngineResult extends PlayCameraEngineState {
  actions: PlayCameraEngineActions;
}

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.normalMap?.dispose();
        std.roughnessMap?.dispose();
        std.metalnessMap?.dispose();
        std.aoMap?.dispose();
        std.emissiveMap?.dispose();
        m.dispose();
      }
    }
  });
}

export function usePlayCameraEngine(
  canvasRef: RefObject<HTMLCanvasElement>
): UsePlayCameraEngineResult {
  const [state, setState] = useState<PlayCameraEngineState>({
    app: null,
    scene: null,
    camera: null,
    isInitialized: false,
    isXRAvailable: false,
    xrMode: 'none',
    error: null,
  });

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const panoMeshRef = useRef<THREE.Mesh | null>(null);
  const modelGroupRef = useRef<THREE.Object3D | null>(null);
  const activeXRSessionRef = useRef<XRSession | null>(null);
  const loopActiveRef = useRef(false);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  const cleanupEngine = useCallback(() => {
    loopActiveRef.current = false;

    if (activeXRSessionRef.current) {
      activeXRSessionRef.current.end().catch(() => {});
      activeXRSessionRef.current = null;
    }

    if (resizeObserverRef.current) {
      resizeObserverRef.current.disconnect();
      resizeObserverRef.current = null;
    }

    if (controlsRef.current) {
      controlsRef.current.dispose();
      controlsRef.current = null;
    }

    if (panoMeshRef.current) {
      sceneRef.current?.remove(panoMeshRef.current);
      disposeObject3D(panoMeshRef.current);
      panoMeshRef.current = null;
    }

    if (modelGroupRef.current) {
      sceneRef.current?.remove(modelGroupRef.current);
      disposeObject3D(modelGroupRef.current);
      modelGroupRef.current = null;
    }

    if (rendererRef.current) {
      rendererRef.current.setAnimationLoop(null);
      rendererRef.current.dispose();
      rendererRef.current = null;
    }

    sceneRef.current = null;
    cameraRef.current = null;
  }, []);

  useEffect(() => {
    const canvas = canvasRef?.current;
    if (!canvas) return;
    let cancelled = false;

    const init = async () => {
      try {
        const xrSupported = typeof navigator !== 'undefined' && 'xr' in navigator;
        let xrAvailable = false;
        if (xrSupported && navigator.xr) {
          try {
            xrAvailable = await navigator.xr.isSessionSupported('immersive-vr');
          } catch {
            xrAvailable = false;
          }
        }
        if (cancelled) return;

        const width = Math.max(canvas.clientWidth || canvas.parentElement?.clientWidth || 640, 1);
        const height = Math.max(canvas.clientHeight || canvas.parentElement?.clientHeight || 360, 1);

        const renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height, false);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.xr.enabled = true;

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x090d16);

        const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 2000);
        camera.position.set(0, 1.6, 5);

        const controls = new OrbitControls(camera, canvas);
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.target.set(0, 1.4, 0);
        controls.update();

        const hemiLight = new THREE.HemisphereLight(0xf3f6ff, 0x1e293b, 0.9);
        scene.add(hemiLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 1.8);
        dirLight.position.set(6, 10, 6);
        scene.add(dirLight);

        const onContextLost = (e: Event) => {
          e.preventDefault();
          renderer.setAnimationLoop(null);
          loopActiveRef.current = false;
        };
        const onContextRestored = () => {
          if (!rendererRef.current) return;
          loopActiveRef.current = true;
          renderer.setAnimationLoop(() => {
            controls.update();
            renderer.render(scene, camera);
          });
        };
        canvas.addEventListener('webglcontextlost', onContextLost);
        canvas.addEventListener('webglcontextrestored', onContextRestored);

        if (typeof ResizeObserver !== 'undefined') {
          const observer = new ResizeObserver(() => {
            const w = Math.max(canvas.clientWidth || canvas.parentElement?.clientWidth || 1, 1);
            const h = Math.max(canvas.clientHeight || canvas.parentElement?.clientHeight || 1, 1);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h, false);
          });
          observer.observe(canvas.parentElement || canvas);
          resizeObserverRef.current = observer;
        }

        rendererRef.current = renderer;
        sceneRef.current = scene;
        cameraRef.current = camera;
        controlsRef.current = controls;

        loopActiveRef.current = true;
        renderer.setAnimationLoop(() => {
          controls.update();
          renderer.render(scene, camera);
        });

        setState({
          app: renderer,
          scene,
          camera,
          isInitialized: true,
          isXRAvailable: xrAvailable,
          xrMode: 'none',
          error: null,
        });

        return () => {
          canvas.removeEventListener('webglcontextlost', onContextLost);
          canvas.removeEventListener('webglcontextrestored', onContextRestored);
        };
      } catch (err) {
        if (!cancelled) {
          const errorMessage =
            err instanceof Error ? err.message : 'Failed to initialize Three.js XR engine';
          setState((prev) => ({ ...prev, error: errorMessage }));
        }
      }
    };

    let removeContextListeners: (() => void) | undefined;
    init().then((cleanup) => {
      removeContextListeners = cleanup;
    });

    return () => {
      cancelled = true;
      removeContextListeners?.();
      cleanupEngine();
    };
  }, [canvasRef, cleanupEngine]);

  const initEngine = useCallback(async () => {
    // Lifecycle managed by useEffect
  }, []);

  const startVR = useCallback(async () => {
    const renderer = rendererRef.current;
    if (!renderer || typeof navigator === 'undefined' || !navigator.xr) return;

    try {
      const session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
      });
      activeXRSessionRef.current = session;
      session.addEventListener('end', () => {
        activeXRSessionRef.current = null;
        setState((prev) => ({ ...prev, xrMode: 'none' }));
      });
      await renderer.xr.setSession(session);
      setState((prev) => ({ ...prev, xrMode: 'vr', error: null }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : 'Failed to start VR session',
      }));
    }
  }, []);

  const startAR = useCallback(async () => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    if (!renderer || typeof navigator === 'undefined' || !navigator.xr) return;

    try {
      const session = await navigator.xr.requestSession('immersive-ar', {
        requiredFeatures: ['hit-test'],
        optionalFeatures: ['local-floor', 'dom-overlay', 'light-estimation'],
      });
      activeXRSessionRef.current = session;
      const prevBg = scene?.background ?? null;
      if (scene) scene.background = null;

      session.addEventListener('end', () => {
        activeXRSessionRef.current = null;
        if (scene) scene.background = prevBg || new THREE.Color(0x090d16);
        setState((prev) => ({ ...prev, xrMode: 'none' }));
      });
      await renderer.xr.setSession(session);
      setState((prev) => ({ ...prev, xrMode: 'ar', error: null }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : 'Failed to start AR session',
      }));
    }
  }, []);

  const endXR = useCallback(async () => {
    if (!activeXRSessionRef.current) {
      setState((prev) => ({ ...prev, xrMode: 'none' }));
      return;
    }

    try {
      await activeXRSessionRef.current.end();
      activeXRSessionRef.current = null;
      setState((prev) => ({ ...prev, xrMode: 'none' }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : 'Failed to end XR session',
      }));
    }
  }, []);

  const destroy = useCallback(() => {
    cleanupEngine();
    setState({
      app: null,
      scene: null,
      camera: null,
      isInitialized: false,
      isXRAvailable: false,
      xrMode: 'none',
      error: null,
    });
  }, [cleanupEngine]);

  const startAnimationLoop = useCallback(() => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!renderer || !scene || !camera || loopActiveRef.current) return;

    loopActiveRef.current = true;
    renderer.setAnimationLoop(() => {
      controls?.update();
      renderer.render(scene, camera);
    });
  }, []);

  const loadPanorama = useCallback(async (imageUrl: string) => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!scene || !imageUrl) return;

    try {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      const texture = await loader.loadAsync(imageUrl);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;

      if (panoMeshRef.current) {
        scene.remove(panoMeshRef.current);
        disposeObject3D(panoMeshRef.current);
        panoMeshRef.current = null;
      }

      const geo = new THREE.SphereGeometry(500, 60, 40);
      geo.scale(-1, 1, 1);
      const mat = new THREE.MeshBasicMaterial({ map: texture, depthWrite: false });
      const sphere = new THREE.Mesh(geo, mat);
      sphere.rotation.y = Math.PI / 2;
      scene.add(sphere);
      panoMeshRef.current = sphere;

      if (camera && controls) {
        camera.position.set(0, 0, 0.01);
        controls.target.set(0, 0, 0);
        controls.update();
      }
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : 'Failed to load panorama',
      }));
    }
  }, []);

  const loadModel = useCallback(async (modelUrl: string): Promise<THREE.Object3D | null> => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!scene || !modelUrl) return null;

    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(modelUrl);
      const root = gltf.scene;

      if (modelGroupRef.current) {
        scene.remove(modelGroupRef.current);
        disposeObject3D(modelGroupRef.current);
        modelGroupRef.current = null;
      }

      // Normalize scale and ground the imported architectural mesh
      const box = new THREE.Box3().setFromObject(root);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const scale = 6 / maxDim;
      root.scale.setScalar(scale);
      root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

      scene.add(root);
      modelGroupRef.current = root;

      if (camera && controls) {
        camera.position.set(0, 2.2, 6);
        controls.target.set(0, 1.2, 0);
        controls.update();
      }
      return root;
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : 'Failed to load 3D model',
      }));
      return null;
    }
  }, []);

  return {
    ...state,
    actions: {
      initEngine,
      startVR,
      startAR,
      endXR,
      destroy,
      loadPanorama,
      loadModel,
      startAnimationLoop,
    },
  };
}
