
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export type TourSummary = any;
export const TourSummary: any = {};
export function addComment(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function addTask(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function createTour(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function deleteTour(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function duplicateTour(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function inviteMember(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export async function listComments(..._args: any[]): Promise<any> { return []; }
export async function listMembers(..._args: any[]): Promise<any> { return []; }
export async function listTasks(..._args: any[]): Promise<any> { return []; }
export async function listTours(..._args: any[]): Promise<any> { return []; }
export async function listWaypoints(..._args: any[]): Promise<any> { return []; }
export function setMemberRole(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function setWaypoints(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function toggleTask(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function updateTourMeta(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
