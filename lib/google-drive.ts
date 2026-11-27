
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export const DEMO_DRIVE_FILES: any = [];
export type DriveFile = any;
export const DriveFile: any = {};
export type DriveStorageQuota = any;
export const DriveStorageQuota: any = {};
export function createDriveFolder(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export async function fetchGoogleDriveFiles(..._args: any[]): Promise<any> { return []; }
export function fetchGoogleDriveQuota(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
