
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export type EngineDescriptor = any;
export const EngineDescriptor: any = {};
export type EngineId = any;
export const EngineId: any = {};
export function getEngine(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
