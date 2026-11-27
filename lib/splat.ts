import { create } from "zustand";

function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export type ToolType = any;
export const ToolType: any = {};
export const useSplatEditorStore: any = create<any>((set) => makeSafeProxy({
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
  activeTab: "design",
  tool: "select",
  setState: (patch: any) => set((s: any) => ({ ...s, ...patch })),
}));
