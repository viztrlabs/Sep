import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

export interface ClientDirectoryRecord {
  id: string;
  name: string;
  firmName: string;
  email: string;
  phone: string;
  tier: 'Enterprise VIP' | 'Standard Studio' | 'Retainer Partner';
  activeProjects: number;
  totalSpend: string;
  status: 'Active' | 'Pending Review' | 'Archived';
  portalAccessCode: string;
  assignedDirector: string;
  joinedDate: string;
  notes: string;
  logoUrl?: string;
}

export const CLIENTS_DB: ClientDirectoryRecord[] = [];

export interface ClientDirectoryFilter {
  tier?: string;
  query?: string;
  accessCode?: string;
  id?: string;
  email?: string;
}

export function toPublicClient(client: ClientDirectoryRecord) {
  const { portalAccessCode: _redacted, notes: _privateNotes, totalSpend: _spend, ...safe } = client;
  return safe;
}

export async function listClientDirectory(
  filters: ClientDirectoryFilter = {}
): Promise<ClientDirectoryRecord[]> {
  let records: ClientDirectoryRecord[] = [...CLIENTS_DB];

  if (isSupabaseAdminConfigured()) {
    const { data, error } = await getSupabaseAdmin()
      .from('profiles')
      .select('id, email, full_name, company, phone, avatar_url, status, created_at, metadata')
      .eq('role', 'client')
      .order('created_at', { ascending: false })
      .limit(200);

    if (!error && Array.isArray(data)) {
      records = data.map((row: any) => ({
        id: row.id,
        name: row.full_name || row.email?.split('@')[0] || 'Client',
        firmName: row.company || 'Independent Studio',
        email: row.email || '',
        phone: row.phone || '',
        tier: row.metadata?.tier || 'Standard Studio',
        activeProjects: Number(row.metadata?.activeProjects ?? 0),
        totalSpend: row.metadata?.totalSpend || '$0',
        status: row.status === 'active' ? 'Active' : row.status === 'invited' ? 'Pending Review' : 'Archived',
        portalAccessCode: row.metadata?.portalAccessCode || '',
        assignedDirector: row.metadata?.assignedDirector || 'VizTR Production Lead',
        joinedDate: row.created_at || new Date().toISOString(),
        notes: row.metadata?.notes || '',
        logoUrl: row.avatar_url || undefined,
      }));
    }
  }

  if (filters.id) records = records.filter((c) => c.id === filters.id);
  if (filters.email) records = records.filter((c) => c.email.toLowerCase() === filters.email!.toLowerCase());
  if (filters.tier) records = records.filter((c) => c.tier === filters.tier);
  if (filters.accessCode) records = records.filter((c) => c.portalAccessCode === filters.accessCode);
  if (filters.query) {
    const q = filters.query.toLowerCase();
    records = records.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.firmName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }

  return records;
}
