
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export class TelegramApiError extends Error { constructor(message = "TelegramApiError", public status = 400) { super(message); this.name = "TelegramApiError"; } }
export function createTelegramClient(..._args: any[]): any { return Promise.resolve({ ok: true, data: null, items: [] }); }
