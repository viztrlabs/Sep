
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export type ConnectedDriveAccount = any;
export const ConnectedDriveAccount: any = {};
export type ConnectedMeetAccount = any;
export const ConnectedMeetAccount: any = {};
export function connectGoogleDrive(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function connectGoogleMeet(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function disconnectGoogleDrive(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function getCachedAccessToken(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function initAuth(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
