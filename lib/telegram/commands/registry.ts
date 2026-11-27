
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export const COMMAND_HANDLERS: any = {};
export function getCommandHandler(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
export function isKnownCommand(..._args: any[]): boolean { return false; }
