import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

export interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  company?: string;
  phone?: string;
  service?: string;
  service_interest?: string;
  budget?: string;
  message?: string;
  status: string;
  createdAt: string;
  created_at?: string;
  updated_at?: string;
}

let inMemoryContacts: ContactSubmission[] = [];

export async function getContactStore(): Promise<ContactSubmission[]> {
  if (isSupabaseAdminConfigured()) {
    try {
      const { data, error } = await getSupabaseAdmin()
        .from('enquiries')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(250);

      if (!error && Array.isArray(data)) {
        return data.map((row: Record<string, unknown>) => {
          const created = String(row.created_at || new Date().toISOString());
          const updated = String(row.updated_at || created);
          const svc = row.service_slug ? String(row.service_slug) : undefined;
          return {
            id: String(row.id),
            name: String(row.full_name || ''),
            email: String(row.email || ''),
            company: row.company ? String(row.company) : undefined,
            phone: row.phone ? String(row.phone) : undefined,
            service: svc,
            service_interest: svc,
            budget: row.budget_range ? String(row.budget_range) : undefined,
            message: row.message ? String(row.message) : undefined,
            status: String(row.status || 'new'),
            createdAt: created,
            created_at: created,
            updated_at: updated,
          };
        });
      }
    } catch {
      // Fall back to in-memory store
    }
  }
  return [...inMemoryContacts];
}

export async function setContactStore(next: ContactSubmission[]): Promise<void> {
  inMemoryContacts = [...next].slice(0, 250);
}

export async function addContactToStore(entry: ContactSubmission): Promise<void> {
  const normalized: ContactSubmission = {
    ...entry,
    service: entry.service || entry.service_interest,
    service_interest: entry.service_interest || entry.service,
    created_at: entry.created_at || entry.createdAt,
    updated_at: entry.updated_at || entry.createdAt,
  };
  inMemoryContacts = [normalized, ...inMemoryContacts.filter((c) => c.id !== normalized.id)].slice(0, 250);
}

export async function updateContactStatusInStore(
  id: string,
  status: string
): Promise<ContactSubmission | null> {
  const updatedAt = new Date().toISOString();
  if (isSupabaseAdminConfigured()) {
    try {
      const { data, error } = await getSupabaseAdmin()
        .from('enquiries')
        .update({ status, updated_at: updatedAt })
        .eq('id', id)
        .select('*')
        .maybeSingle();

      if (!error && data) {
        const created = String(data.created_at || updatedAt);
        const svc = data.service_slug ? String(data.service_slug) : undefined;
        return {
          id: String(data.id),
          name: String(data.full_name || ''),
          email: String(data.email || ''),
          company: data.company ? String(data.company) : undefined,
          phone: data.phone ? String(data.phone) : undefined,
          service: svc,
          service_interest: svc,
          message: data.message ? String(data.message) : undefined,
          status: String(data.status || status),
          createdAt: created,
          created_at: created,
          updated_at: updatedAt,
        };
      }
    } catch {
      // Fall through to in-memory update
    }
  }

  const idx = inMemoryContacts.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  const updated: ContactSubmission = {
    ...inMemoryContacts[idx],
    status,
    updated_at: updatedAt,
  };
  inMemoryContacts[idx] = updated;
  return updated;
}

export async function deleteContactFromStore(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    try {
      const { error } = await getSupabaseAdmin().from('enquiries').delete().eq('id', id);
      if (!error) {
        inMemoryContacts = inMemoryContacts.filter((c) => c.id !== id);
        return true;
      }
    } catch {
      // Fall through to in-memory delete
    }
  }
  const before = inMemoryContacts.length;
  inMemoryContacts = inMemoryContacts.filter((c) => c.id !== id);
  return inMemoryContacts.length < before;
}

export function applyContactFilters(
  contacts: ContactSubmission[],
  filters: { status?: string; service?: string; service_interest?: string; search?: string }
): ContactSubmission[] {
  let result = [...contacts];
  if (filters.status && filters.status !== 'all') {
    result = result.filter((c) => c.status === filters.status);
  }
  const svcFilter = filters.service_interest || filters.service;
  if (svcFilter && svcFilter !== 'all') {
    result = result.filter((c) => (c.service_interest || c.service) === svcFilter);
  }
  if (filters.search) {
    const q = filters.search.toLowerCase();
    result = result.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.company || '').toLowerCase().includes(q) ||
        (c.message || '').toLowerCase().includes(q)
    );
  }
  return result;
}

export function paginateContacts(contacts: ContactSubmission[], page = 1, limit = 20) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(100, Math.max(1, limit));
  const start = (safePage - 1) * safeLimit;
  const data = contacts.slice(start, start + safeLimit);
  return {
    data,
    total: contacts.length,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(contacts.length / safeLimit)),
  };
}

export function computeContactStats(contacts: ContactSubmission[]) {
  return {
    total: contacts.length,
    new: contacts.filter((c) => c.status === 'new').length,
    read: contacts.filter((c) => c.status === 'read').length,
    responded: contacts.filter((c) => c.status === 'responded').length,
    archived: contacts.filter((c) => c.status === 'archived').length,
  };
}
