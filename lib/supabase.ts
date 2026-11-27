import { createClient as createSupabaseClient } from '@supabase/supabase-js';

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  return /^https?:\/\/.+/.test(url) && key.length > 0;
}

function createNoopQuery(): any {
  const result = { data: [], error: null, count: 0 };
  const chain: any = new Proxy(
    () => chain,
    {
      get(_target, prop) {
        if (prop === 'then') return (resolve: any) => resolve(result);
        if (prop === 'single' || prop === 'maybeSingle') return () => Promise.resolve({ data: null, error: null });
        if (prop === 'data') return [];
        if (prop === 'error') return null;
        return () => chain;
      },
    }
  );
  return chain;
}

export function createMockSupabase(): any {
  return {
    from: () => createNoopQuery(),
    rpc: async () => ({ data: null, error: null }),
    auth: {
      getUser: async () => ({ data: { user: null }, error: null }),
      getSession: async () => ({ data: { session: null }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signInWithPassword: async () => ({ data: null, error: { message: 'Supabase not configured' } }),
      signOut: async () => ({ error: null }),
    },
    channel: () => ({
      on() { return this; },
      subscribe() { return this; },
      unsubscribe() {},
    }),
    removeChannel: () => {},
    storage: {
      from: () => ({
        upload: async () => ({ data: null, error: null }),
        getPublicUrl: (path: string) => ({ data: { publicUrl: path } }),
        createSignedUrl: async (path: string) => ({ data: { signedUrl: path }, error: null }),
        list: async () => ({ data: [], error: null }),
        remove: async () => ({ data: [], error: null }),
      }),
    },
  };
}

let supabaseClient: any;
try {
  supabaseClient = isSupabaseConfigured()
    ? createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
    : createMockSupabase();
} catch {
  supabaseClient = createMockSupabase();
}

export const supabase: any = supabaseClient;
