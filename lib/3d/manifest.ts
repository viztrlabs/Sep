
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export type AssetManifest = any;
export const AssetManifest: any = {};
export function validateManifest(...args: any[]): any { return args[0] ?? {}; }
