
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export function useEngineTelemetry(..._args: any[]): any {
  return makeSafeProxy({ loading: false, error: null, data: null, projects: [], session: null, telemetry: { fps: 60 }, refresh: async () => {} });
}
