import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { createMockRepositoryFactorySync } from './mock-repositories';

interface CrudOptions {
  table: string;
  primaryKey?: string;
  orderBy?: string;
}

function createSupabaseTableRepo({ table, primaryKey = 'id', orderBy = 'created_at' }: CrudOptions) {
  const admin = () => getSupabaseAdmin();

  return {
    async list(opts?: { page?: number; limit?: number; filters?: Record<string, any> }) {
      const page = Math.max(1, opts?.page ?? 1);
      const limit = Math.min(100, Math.max(1, opts?.limit ?? 20));
      const from = (page - 1) * limit;
      const to = from + limit - 1;

      let query = admin().from(table).select('*', { count: 'exact' });
      if (opts?.filters) {
        for (const [col, val] of Object.entries(opts.filters)) {
          if (val !== undefined && val !== null && val !== '') {
            query = query.eq(col, val);
          }
        }
      }
      query = query.order(orderBy, { ascending: false }).range(from, to);

      const { data, error, count } = await query;
      if (error) throw new Error(error.message);
      return { items: data ?? [], data: data ?? [], total: count ?? (data?.length ?? 0), page, limit };
    },

    async findAll(filters?: Record<string, any>) {
      let query = admin().from(table).select('*').order(orderBy, { ascending: false }).limit(200);
      if (filters) {
        for (const [col, val] of Object.entries(filters)) {
          if (val !== undefined && val !== null && val !== '') {
            query = query.eq(col, val);
          }
        }
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return { data: data ?? [], items: data ?? [] };
    },

    async findById(id: string) {
      const { data, error } = await admin().from(table).select('*').eq(primaryKey, id).maybeSingle();
      if (error) throw new Error(error.message);
      return data ?? null;
    },

    async getById(id: string) {
      return this.findById(id);
    },

    async create(payload: Record<string, any>) {
      const { data, error } = await admin().from(table).insert(payload).select('*').single();
      if (error) throw new Error(error.message);
      return data;
    },

    async update(id: string, payload: Record<string, any>) {
      const { data, error } = await admin()
        .from(table)
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq(primaryKey, id)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },

    async delete(id: string) {
      const { error } = await admin().from(table).delete().eq(primaryKey, id);
      if (error) throw new Error(error.message);
      return true;
    },

    async getStats() {
      const { count, error } = await admin().from(table).select(primaryKey, { count: 'exact', head: true });
      if (error) throw new Error(error.message);
      return { total: count ?? 0 };
    },
  };
}

export function createSupabaseRepositoryFactory() {
  if (!isSupabaseAdminConfigured()) {
    return createMockRepositoryFactorySync();
  }

  const bookingsBase = createSupabaseTableRepo({ table: 'bookings' });
  const ga4Base = createSupabaseTableRepo({ table: 'ga4_credentials' });
  const featuresBase = createSupabaseTableRepo({ table: 'feature_flags', primaryKey: 'flag_key', orderBy: 'updated_at' });

  return {
    source: 'supabase' as const,
    profiles: createSupabaseTableRepo({ table: 'profiles' }),
    users: createSupabaseTableRepo({ table: 'profiles' }),
    projects: createSupabaseTableRepo({ table: 'projects' }),
    projectMemberships: createSupabaseTableRepo({ table: 'project_memberships' }),
    experiences: createSupabaseTableRepo({ table: 'experiences' }),
    assets: createSupabaseTableRepo({ table: 'assets' }),
    enquiries: createSupabaseTableRepo({ table: 'enquiries' }),
    bookings: {
      ...bookingsBase,
      async approve(id: string, extra?: Record<string, any>) {
        return bookingsBase.update(id, { status: 'confirmed', ...extra });
      },
      async reject(id: string, extra?: Record<string, any>) {
        return bookingsBase.update(id, { status: 'cancelled', ...extra });
      },
    },
    tours: createSupabaseTableRepo({ table: 'tours' }),
    portfolioItems: createSupabaseTableRepo({ table: 'portfolio_items', orderBy: 'sort_order' }),
    cmsPages: createSupabaseTableRepo({ table: 'cms_pages', orderBy: 'updated_at' }),
    services: createSupabaseTableRepo({ table: 'service_catalog', orderBy: 'sort_order' }),
    featureFlags: featuresBase,
    features: featuresBase,
    notifications: createSupabaseTableRepo({ table: 'notifications' }),
    auditLogs: createSupabaseTableRepo({ table: 'audit_logs' }),
    ga4Credentials: {
      ...ga4Base,
      async findActive() {
        const { data, error } = await getSupabaseAdmin()
          .from('ga4_credentials')
          .select('*')
          .eq('is_active', true)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) throw new Error(error.message);
        return data ?? null;
      },
      async create(payload: Record<string, any>) {
        return ga4Base.create({
          property_id: payload.propertyId ?? payload.property_id,
          service_account_email: payload.serviceAccountEmail ?? payload.service_account_email,
          encrypted_private_key: payload.privateKey ?? payload.encrypted_private_key,
          key_fingerprint: payload.keyFingerprint ?? payload.key_fingerprint,
          is_active: payload.isActive ?? payload.is_active ?? true,
        });
      },
      async update(id: string, payload: Record<string, any>) {
        const mapped: Record<string, any> = {};
        if (payload.propertyId !== undefined) mapped.property_id = payload.propertyId;
        if (payload.serviceAccountEmail !== undefined) mapped.service_account_email = payload.serviceAccountEmail;
        if (payload.privateKey !== undefined) mapped.encrypted_private_key = payload.privateKey;
        if (payload.keyFingerprint !== undefined) mapped.key_fingerprint = payload.keyFingerprint;
        if (payload.isActive !== undefined) mapped.is_active = payload.isActive;
        return ga4Base.update(id, mapped);
      },
    },
    gtmSettings: {
      async get() {
        const { data, error } = await getSupabaseAdmin()
          .from('gtm_settings')
          .select('*')
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) return null;
        return {
          id: data.id,
          containerId: data.container_id,
          isEnabled: data.is_enabled,
          defaultRule: data.default_rule || 'include_all',
          pageRules: Array.isArray(data.page_rules) ? data.page_rules : [],
          updatedAt: data.updated_at,
        };
      },
      async update(payload: {
        containerId: string;
        isEnabled: boolean;
        defaultRule: 'include_all' | 'exclude_all';
        pageRules: unknown[];
      }) {
        const db = getSupabaseAdmin();
        const { data: existing } = await db
          .from('gtm_settings')
          .select('id')
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        const rowPayload = {
          container_id: payload.containerId,
          is_enabled: payload.isEnabled,
          default_rule: payload.defaultRule,
          page_rules: payload.pageRules,
          updated_by: 'super_admin',
          updated_at: new Date().toISOString(),
        };

        const query = existing?.id
          ? db.from('gtm_settings').update(rowPayload).eq('id', existing.id).select('*').single()
          : db.from('gtm_settings').insert(rowPayload).select('*').single();

        const { data, error } = await query;
        if (error) throw new Error(error.message);
        return {
          id: data.id,
          containerId: data.container_id,
          isEnabled: data.is_enabled,
          defaultRule: data.default_rule || 'include_all',
          pageRules: Array.isArray(data.page_rules) ? data.page_rules : [],
          updatedAt: data.updated_at,
        };
      },
    },
  };
}
