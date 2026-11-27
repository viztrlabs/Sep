
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export type ManifestHotspot = any;
export const ManifestHotspot: any = {};
export type ManifestLink = any;
export const ManifestLink: any = {};
export type ManifestScene = any;
export const ManifestScene: any = {};
export function buildTourManifest(...args: any[]): any { return args[0] ?? {}; }
export function layoutGalaxyEdges(...args: any[]): any { return args[0] ?? {}; }
export function layoutGalaxyNodes(...args: any[]): any { return args[0] ?? {}; }
export function manifestSceneToTourScene(...args: any[]): any { return args[0] ?? {}; }
