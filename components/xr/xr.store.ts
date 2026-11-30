// WebXR State Management - Pure Zustand (Immutable Updates, Zero Immer Overhead)

import { create } from 'zustand';
import { XRDeviceCapabilities } from './hooks/webxr-service';
import { XRScene, AnnotationItem } from './xr.types';

export interface WebXRState {
  // Session state
  session: {
    isActive: boolean;
    mode: 'none' | 'vr' | 'ar';
    deviceCapabilities: XRDeviceCapabilities;
  };

  // Mode management
  currentMode: 'tour' | 'vr' | 'ar';

  // Scene management
  scenes: XRScene[];
  currentSceneId: string;
  viewedScenes: string[];
  isTransitioning: boolean;

  // Annotations
  activeAnnotation: AnnotationItem | null;

  // Device information
  deviceInfo: {
    userAgent: string;
    isMobile: boolean;
    hasTouch: boolean;
    pixelRatio: number;
  };

  // Performance metrics
  performance: {
    fps: number;
    drawCalls: number;
    triangles: number;
    memoryUsage: number;
  };

  // User preferences
  preferences: {
    enableHaptics: boolean;
    enableHandTracking: boolean;
    enablePlaneDetection: boolean;
    enableAnchors: boolean;
    fieldOfView: number;
    advancedLighting: boolean;
    postProcessing: boolean;
  };

  // System status
  system: {
    isInitialized: boolean;
    isLoading: boolean;
    error: string | null;
    lastUpdate: number;
  };
}

export interface WebXRActions {
  // Session management
  initializeSession: (mode: 'immersive-vr' | 'immersive-ar') => Promise<boolean>;
  endSession: () => Promise<boolean>;
  toggleSession: () => Promise<void>;

  // Mode management
  setMode: (mode: 'tour' | 'vr' | 'ar') => void;

  // Scene management
  setScene: (sceneId: string) => void;
  setScenes: (scenes: XRScene[]) => void;

  // Annotations
  showAnnotation: (hotspotId: string) => void;
  hideAnnotation: () => void;

  // Cinematic entry
  completeEntry: () => void;

  // Device capability management
  updateDeviceCapabilities: (capabilities: Partial<XRDeviceCapabilities>) => void;
  detectDeviceCapabilities: () => Promise<void>;

  // User preferences
  updatePreferences: (preferences: Partial<WebXRState['preferences']>) => void;
  resetPreferences: () => void;

  // Performance monitoring
  updatePerformanceMetrics: (metrics: Partial<WebXRState['performance']>) => void;

  // System status
  setInitialized: (initialized: boolean) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;

  // Utility functions
  reset: () => void;
  exportState: () => Partial<WebXRState>;
  importState: (state: Partial<WebXRState>) => void;
}

const initialState: WebXRState = {
  session: {
    isActive: false,
    mode: 'none',
    deviceCapabilities: {
      hasWebXR: false,
      hasVR: false,
      hasAR: false,
      supportsHandTracking: false,
      supportsPlaneDetection: false,
      supportsAnchorSystem: false,
      maxFoveation: 1.0,
      recommendedFov: 1.4,
      supportsDepthSensing: false,
    },
  },
  currentMode: 'tour',
  scenes: [],
  currentSceneId: 'scene-01',
  viewedScenes: [],
  isTransitioning: false,
  activeAnnotation: null,
  deviceInfo: {
    userAgent: '',
    isMobile: false,
    hasTouch: false,
    pixelRatio: 1.0,
  },
  performance: {
    fps: 60,
    drawCalls: 0,
    triangles: 0,
    memoryUsage: 0,
  },
  preferences: {
    enableHaptics: true,
    enableHandTracking: true,
    enablePlaneDetection: false,
    enableAnchors: false,
    fieldOfView: 1.4,
    advancedLighting: true,
    postProcessing: true,
  },
  system: {
    isInitialized: false,
    isLoading: false,
    error: null,
    lastUpdate: Date.now(),
  },
};

export const useWebXRStore = create<WebXRState & WebXRActions>()((set, get) => ({
  ...initialState,

  setMode: (mode) => {
    set((state) => ({
      currentMode: mode,
      system: { ...state.system, lastUpdate: Date.now() },
    }));
  },

  setScene: (sceneId) => {
    set((state) => ({
      currentSceneId: sceneId,
      viewedScenes: state.viewedScenes.includes(sceneId)
        ? state.viewedScenes
        : [...state.viewedScenes, sceneId],
      system: { ...state.system, lastUpdate: Date.now() },
    }));
  },

  setScenes: (scenes) => {
    set((state) => ({
      scenes,
      currentSceneId:
        scenes.length > 0 && !scenes.some((s) => s.id === state.currentSceneId)
          ? scenes[0].id
          : state.currentSceneId,
      system: { ...state.system, lastUpdate: Date.now() },
    }));
  },

  showAnnotation: (hotspotId) => {
    set((state) => {
      const scene = state.scenes.find((s) => s.id === state.currentSceneId);
      const hotspot = scene?.hotspots.find((h) => h.id === hotspotId);
      const activeAnnotation: AnnotationItem = hotspot
        ? { id: hotspotId, hotspotId, title: hotspot.title, text: hotspot.title }
        : { id: hotspotId, hotspotId, title: '', text: '' };
      return {
        activeAnnotation,
        system: { ...state.system, lastUpdate: Date.now() },
      };
    });
  },

  hideAnnotation: () => {
    set((state) => ({
      activeAnnotation: null,
      system: { ...state.system, lastUpdate: Date.now() },
    }));
  },

  completeEntry: () => {
    set((state) => ({
      currentMode: 'tour',
      system: { ...state.system, lastUpdate: Date.now() },
    }));
  },

  initializeSession: async (mode) => {
    try {
      set((state) => ({
        system: { ...state.system, isLoading: true, error: null },
      }));

      const { webxrService } = await import('./hooks/webxr-service');
      const success = await webxrService.initializeWebXR(mode);

      if (success.success) {
        set((state) => ({
          session: {
            ...state.session,
            isActive: true,
            mode: mode === 'immersive-vr' ? 'vr' : 'ar',
          },
          system: {
            ...state.system,
            isLoading: false,
            lastUpdate: Date.now(),
          },
        }));
      } else {
        set((state) => ({
          system: {
            ...state.system,
            isLoading: false,
            error: success.error || 'Failed to initialize WebXR session',
          },
        }));
      }

      return success.success;
    } catch (error) {
      set((state) => ({
        system: {
          ...state.system,
          error: error instanceof Error ? error.message : 'Unknown error',
          isLoading: false,
        },
      }));
      return false;
    }
  },

  endSession: async () => {
    try {
      const { webxrService } = await import('./hooks/webxr-service');
      const success = await webxrService.endWebXRSession();

      if (success) {
        set((state) => ({
          session: {
            ...state.session,
            isActive: false,
            mode: 'none',
          },
          system: { ...state.system, lastUpdate: Date.now() },
        }));
      }

      return success;
    } catch (error) {
      set((state) => ({
        system: {
          ...state.system,
          error: error instanceof Error ? error.message : 'Failed to end WebXR session',
        },
      }));
      return false;
    }
  },

  toggleSession: async () => {
    const { session } = get();
    if (session.isActive) {
      await get().endSession();
    } else {
      await get().initializeSession(session.mode === 'none' ? 'immersive-vr' : 'immersive-ar');
    }
  },

  updateDeviceCapabilities: (capabilities) => {
    set((state) => ({
      session: {
        ...state.session,
        deviceCapabilities: {
          ...state.session.deviceCapabilities,
          ...capabilities,
        },
      },
      system: { ...state.system, lastUpdate: Date.now() },
    }));
  },

  detectDeviceCapabilities: async () => {
    try {
      const { webxrService } = await import('./hooks/webxr-service');
      const capabilities = webxrService.getDeviceCapabilities();
      set((state) => ({
        session: {
          ...state.session,
          deviceCapabilities: capabilities,
        },
        system: { ...state.system, lastUpdate: Date.now() },
      }));
    } catch (error) {
      set((state) => ({
        system: {
          ...state.system,
          error: error instanceof Error ? error.message : 'Failed to detect device capabilities',
        },
      }));
    }
  },

  updatePreferences: (preferences) => {
    set((state) => ({
      preferences: { ...state.preferences, ...preferences },
      system: { ...state.system, lastUpdate: Date.now() },
    }));
  },

  resetPreferences: () => {
    set((state) => ({
      preferences: { ...initialState.preferences },
      system: { ...state.system, lastUpdate: Date.now() },
    }));
  },

  updatePerformanceMetrics: (metrics) => {
    set((state) => ({
      performance: { ...state.performance, ...metrics },
      system: { ...state.system, lastUpdate: Date.now() },
    }));
  },

  setInitialized: (initialized) => {
    set((state) => ({
      system: { ...state.system, isInitialized: initialized, lastUpdate: Date.now() },
    }));
  },

  setLoading: (loading) => {
    set((state) => ({
      system: { ...state.system, isLoading: loading, lastUpdate: Date.now() },
    }));
  },

  setError: (error) => {
    set((state) => ({
      system: { ...state.system, error, lastUpdate: Date.now() },
    }));
  },

  reset: () => {
    set(() => ({
      ...initialState,
      session: {
        ...initialState.session,
        deviceCapabilities: { ...initialState.session.deviceCapabilities },
      },
      deviceInfo: { ...initialState.deviceInfo },
      performance: { ...initialState.performance },
      preferences: { ...initialState.preferences },
      system: { ...initialState.system, lastUpdate: Date.now() },
    }));
  },

  exportState: () => {
    return { ...get() };
  },

  importState: (partial) => {
    set(() => ({
      ...initialState,
      ...partial,
    }));
  },
}));

export const useWebXRSession = () => useWebXRStore((state) => state.session);
export const useWebXRDeviceInfo = () => useWebXRStore((state) => state.deviceInfo);
export const useWebXRPerformance = () => useWebXRStore((state) => state.performance);
export const useWebXRPrefences = () => useWebXRStore((state) => state.preferences);
export const useWebXRSystem = () => useWebXRStore((state) => state.system);
export const useWebXRSessionStatus = () => useWebXRStore((state) => state.session);
export const useWebXRDeviceCapabilities = () =>
  useWebXRStore((state) => state.session.deviceCapabilities);
export const useIsWebXRActive = () => useWebXRStore((state) => state.session.isActive);
export const useWebXRMode = () => useWebXRStore((state) => state.session.mode);

export const useWebXRQoS = () => {
  const state = useWebXRStore();
  return {
    fps: state.performance.fps,
    isActive: state.session.isActive,
    mode: state.session.mode,
    isLoading: state.system.isLoading,
    error: state.system.error,
  };
};

export default useWebXRStore;

// Alias for backward compatibility — components import useXRStore
export const useXRStore = useWebXRStore;