import { createAdminClient } from '@/lib/supabase/server';

interface ServiceResult<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

const enquiriesMemory: any[] = [];
const registeredUsersMemory = new Map<string, any>();

export function getAuthenticatedSupabase() {
  return createAdminClient();
}

export async function adminApproveReject(
  profileId: string,
  action: 'approve' | 'reject' | string,
  reason?: string
): Promise<ServiceResult> {
  const existing = registeredUsersMemory.get(profileId) || { id: profileId };
  const updated = {
    ...existing,
    status: action === 'approve' ? 'approved' : 'rejected',
    reason,
    updatedAt: new Date().toISOString(),
  };
  registeredUsersMemory.set(profileId, updated);
  return { success: true, data: updated };
}

export async function createEnquiry(input: Record<string, any>): Promise<ServiceResult> {
  const enquiry = {
    id: `enq-${Date.now().toString(36)}`,
    status: 'new',
    createdAt: new Date().toISOString(),
    ...input,
  };
  enquiriesMemory.unshift(enquiry);
  return { success: true, data: enquiry };
}

export async function getEnquiries(
  status?: string,
  serviceType?: string,
  userId?: string
): Promise<ServiceResult<{ enquiries: any[]; total: number }>> {
  let list = [...enquiriesMemory];
  if (status) list = list.filter((e) => e.status === status);
  if (serviceType) list = list.filter((e) => e.serviceType === serviceType || e.service_type === serviceType);
  if (userId) list = list.filter((e) => e.userId === userId || e.user_id === userId);
  return { success: true, data: { enquiries: list, total: list.length } };
}

export async function registerTelegramUser(
  telegramChatId: string | number,
  category: string,
  name?: string,
  email?: string,
  termsAccepted = false,
  termsVersion = '1.0'
): Promise<ServiceResult> {
  const id = `tg-${String(telegramChatId)}`;
  const profile = {
    id,
    telegramChatId: String(telegramChatId),
    category,
    name: name || 'Telegram User',
    email,
    termsAccepted,
    termsVersion,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  registeredUsersMemory.set(id, profile);
  if (email) registeredUsersMemory.set(email.toLowerCase(), profile);
  return { success: true, data: { profileId: id, profile } };
}

export async function isTelegramRegistered(
  telegramChatId: string | number
): Promise<ServiceResult<{ registered: boolean; profileId?: string }>> {
  const found = registeredUsersMemory.get(`tg-${String(telegramChatId)}`);
  return {
    success: true,
    data: { registered: Boolean(found), profileId: found?.id },
  };
}

export async function isUserRegistered(
  email: string
): Promise<ServiceResult<{ registered: boolean; profileId?: string }>> {
  const found = registeredUsersMemory.get(email.toLowerCase());
  return {
    success: true,
    data: { registered: Boolean(found), profileId: found?.id },
  };
}
