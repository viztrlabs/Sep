
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export function notifyEditorSave(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function onEditorSave(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
