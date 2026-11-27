
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export const INITIAL_STORAGE_FILES: any = [];
export const INITIAL_XR_TOKENS: any = [];
export type StorageFileItem = any;
export const StorageFileItem: any = {};
export type XRToken = any;
export const XRToken: any = {};
