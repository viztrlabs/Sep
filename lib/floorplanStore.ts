
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export function createFloorplan(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function deleteFloorplan(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function getFloorplan(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function getFloorplans(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function updateFloorplan(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
