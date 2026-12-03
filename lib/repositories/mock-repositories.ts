function makeCrudRepo() {
  const items: any[] = [];
  return {
    list: async () => ({ items, total: items.length, page: 1, limit: 20 }),
    findAll: async () => items,
    findById: async (id: string) => items.find((i) => i.id === id) ?? null,
    getById: async (id: string) => items.find((i) => i.id === id) ?? null,
    create: async (data: any) => {
      const item = { id: `mock-${Date.now()}`, ...data, createdAt: new Date().toISOString() };
      items.push(item);
      return item;
    },
    update: async (id: string, data: any) => ({ id, ...data, updatedAt: new Date().toISOString() }),
    delete: async (_id: string) => true,
    approve: async (id: string, data?: any) => ({ id, status: 'approved', ...data }),
    reject: async (id: string, data?: any) => ({ id, status: 'rejected', ...data }),
    getStats: async () => ({ total: items.length }),
  };
}

export function createMockRepositoryFactorySync(): any {
  const repos = new Map<string, any>();
  let mockGtmSettings = {
    id: 'mock-gtm-1',
    containerId: 'GTM-WL2Z8H5C',
    isEnabled: true,
    defaultRule: 'include_all' as 'include_all' | 'exclude_all',
    pageRules: [] as any[],
  };
  return new Proxy(
    {
      gtmSettings: {
        get: async () => mockGtmSettings,
        update: async (payload: any) => {
          mockGtmSettings = { ...mockGtmSettings, ...payload };
          return mockGtmSettings;
        },
      },
    },
    {
      get(target: any, prop: string) {
        if (prop in target) return target[prop];
        if (prop === 'then' || typeof prop === 'symbol') return undefined;
        if (!repos.has(prop)) repos.set(prop, makeCrudRepo());
        return repos.get(prop);
      },
    }
  );
}
