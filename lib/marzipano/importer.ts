
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export type ImportAnalysis = any;
export const ImportAnalysis: any = {};
export function analyzeZip(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function importTourFromZip(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
