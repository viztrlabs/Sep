import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

export interface NotificationRecord {
  id: string;
  userId: string;
  title: string;
  body?: string;
  category: string;
  readAt?: string | null;
  actionUrl?: string | null;
  createdAt: string;
}

export async function listUserNotifications(userId: string, limit = 50): Promise<NotificationRecord[]> {
  if (!isSupabaseAdminConfigured() || !userId) return [];
  const { data, error } = await getSupabaseAdmin()
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 100));

  if (error || !Array.isArray(data)) return [];
  return data.map((row: any) => ({
    id: row.id,
    userId: row.user_id,
    title: row.title,
    body: row.body || undefined,
    category: row.category || 'system',
    readAt: row.read_at || null,
    actionUrl: row.action_url || null,
    createdAt: row.created_at,
  }));
}

export async function createNotification(input: {
  userId: string;
  title: string;
  body?: string;
  category?: string;
  actionUrl?: string;
}) {
  if (!isSupabaseAdminConfigured()) return null;
  const { data, error } = await getSupabaseAdmin()
    .from('notifications')
    .insert({
      user_id: input.userId,
      title: input.title,
      body: input.body || null,
      category: input.category || 'system',
      action_url: input.actionUrl || null,
    })
    .select('*')
    .single();
  return error ? null : data;
}

export async function markNotificationRead(id: string, userId: string): Promise<boolean> {
  if (!isSupabaseAdminConfigured()) return false;
  const { error } = await getSupabaseAdmin()
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', userId);
  return !error;
}

/**
 * Browser-safe subtle Web Audio notification chime used by NotificationSettings.
 */
export function playNotificationChime(volume = 0.2): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(Math.min(Math.max(volume, 0), 1) * 0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
  } catch {
    // Ignore autoplay-policy rejections in headless or unmuted-blocked browsers
  }
}
