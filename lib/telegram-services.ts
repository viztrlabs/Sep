
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export function adminApproveReject(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function createEnquiry(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function getAuthenticatedSupabase(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function getEnquiries(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function isTelegramRegistered(..._args: any[]): boolean { return false; }
export function isUserRegistered(..._args: any[]): boolean { return false; }
export function registerTelegramUser(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
