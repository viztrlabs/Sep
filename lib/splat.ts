import { create } from 'zustand';

const noop = () => undefined;

function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'then' || typeof prop === 'symbol') return undefined;
      target[prop] = noop;
      return noop;
    },
  });
}

export type ToolType = 'select' | 'move' | 'rotate' | 'scale' | 'brushSelect' | 'measure' | string;
export const ToolType: any = {};

export interface SplatViewSettings {
  showGrid: boolean;
  showGaussians: boolean;
  fov?: number;
  pointSize?: number;
  [key: string]: any;
}

export interface SplatEditorState {
  activeTool: ToolType;
  setActiveTool: (tool: ToolType) => void;
  tool: ToolType;
  viewSettings: SplatViewSettings;
  updateViewSettings: (patch: Partial<SplatViewSettings>) => void;
  items: any[];
  projects: any[];
  pages: any[];
  posts: any[];
  services: any[];
  media: any[];
  testimonials: any[];
  navItems: any[];
  socialLinks: any[];
  users: any[];
  nodes: any[];
  toggles: any[];
  logs: any[];
  bookings: any[];
  credentials: any[];
  chunks: any[];
  tickets: any[];
  settings: Record<string, any>;
  activeTab: string;
  setState: (patch: any) => void;
}

export const useSplatEditorStore: any = create<any>((set) => {
  const initialState = {
    activeTool: 'select',
    tool: 'select',
    setActiveTool: (tool: ToolType) => set({ activeTool: tool, tool }),
    viewSettings: {
      showGrid: true,
      showGaussians: true,
      fov: 60,
      pointSize: 1.0,
    },
    updateViewSettings: (patch: Partial<SplatViewSettings>) =>
      set((state: any) => ({
        viewSettings: {
          ...state.viewSettings,
          ...patch,
        },
      })),
    items: [],
    projects: [],
    pages: [],
    posts: [],
    services: [],
    media: [],
    testimonials: [],
    navItems: [],
    socialLinks: [],
    users: [],
    nodes: [],
    toggles: [],
    logs: [],
    bookings: [],
    credentials: [],
    chunks: [],
    tickets: [],
    settings: {},
    activeTab: 'design',
    setState: (patch: any) => set((s: any) => ({ ...s, ...patch })),
  };

  return makeSafeProxy(initialState);
});
