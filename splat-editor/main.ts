function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'then' || typeof prop === 'symbol') return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export interface SplatEditorInstance {
  destroy: () => void;
  load: (url: string) => Promise<void>;
  save: () => Promise<any>;
  scene?: any;
}

/**
 * SuperSplat / SplatEditor entry point function
 */
export function main(options: any = {}): SplatEditorInstance {
  const instance: SplatEditorInstance = {
    destroy: () => {},
    load: async (_url: string) => {},
    save: async () => ({}),
    scene: typeof window !== 'undefined' ? (window as any).scene || {} : {},
  };
  return makeSafeProxy(instance);
}

const defaultExport: any = makeSafeProxy({ main });
export default defaultExport;
