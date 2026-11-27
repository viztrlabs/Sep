
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export type ZipEntry = any;
export const ZipEntry: any = {};
export function createZip(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
