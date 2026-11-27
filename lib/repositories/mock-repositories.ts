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
  return new Proxy(
    {},
    {
      get(_target, prop: string) {
        if (prop === 'then' || typeof prop === 'symbol') return undefined;
        if (!repos.has(prop)) repos.set(prop, makeCrudRepo());
        return repos.get(prop);
      },
    }
  );
}
