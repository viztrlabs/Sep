'use client';

import { create } from 'zustand';

export interface BookingFilters {
  search?: string;
  status?: string;
  service_type?: string;
  date_from?: string;
  date_to?: string;
}

export interface BookingPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface BookingStats {
  total: number;
  by_status: Record<string, number>;
  by_service_type: Record<string, number>;
}

export interface BookingItem {
  id: string;
  service_type: string;
  client_name: string;
  client_email: string;
  client_phone?: string;
  company?: string;
  project_description?: string;
  preferred_date: string;
  preferred_time: string;
  timezone: string;
  message?: string;
  status: string;
  admin_notes?: string;
  rejection_reason?: string;
  created_at: string;
  updated_at?: string;
  [key: string]: unknown;
}

function normalizeBooking(raw: Record<string, unknown>): BookingItem {
  const now = new Date().toISOString();
  return {
    ...raw,
    id: String(raw.id || `bk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    service_type: String(raw.service_type || raw.serviceType || 'Other'),
    client_name: String(raw.client_name || raw.clientName || 'Unnamed Client'),
    client_email: String(raw.client_email || raw.clientEmail || ''),
    client_phone: raw.client_phone ? String(raw.client_phone) : raw.clientPhone ? String(raw.clientPhone) : undefined,
    company: raw.company ? String(raw.company) : undefined,
    project_description: raw.project_description ? String(raw.project_description) : undefined,
    preferred_date: String(raw.preferred_date || raw.preferredDate || ''),
    preferred_time: String(raw.preferred_time || raw.preferredTime || ''),
    timezone: String(raw.timezone || 'UTC'),
    message: raw.message ? String(raw.message) : raw.notes ? String(raw.notes) : undefined,
    status: String(raw.status || 'pending'),
    admin_notes: raw.admin_notes ? String(raw.admin_notes) : undefined,
    rejection_reason: raw.rejection_reason ? String(raw.rejection_reason) : undefined,
    created_at: String(raw.created_at || raw.createdAt || now),
    updated_at: raw.updated_at ? String(raw.updated_at) : raw.updatedAt ? String(raw.updatedAt) : undefined,
  };
}

function computeStats(bookings: BookingItem[]): BookingStats {
  const by_status: Record<string, number> = {};
  const by_service_type: Record<string, number> = {};
  for (const b of bookings) {
    const st = b.status || 'pending';
    by_status[st] = (by_status[st] || 0) + 1;
    const svc = b.service_type || 'Other';
    by_service_type[svc] = (by_service_type[svc] || 0) + 1;
  }
  return {
    total: bookings.length,
    by_status,
    by_service_type,
  };
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') return fallback;
  const obj = payload as Record<string, unknown>;
  if (typeof obj.error === 'string') return obj.error;
  if (obj.error && typeof obj.error === 'object') {
    const nested = (obj.error as Record<string, unknown>).message;
    if (typeof nested === 'string') return nested;
  }
  if (typeof obj.message === 'string') return obj.message;
  return fallback;
}

export interface BookingStoreState {
  bookings: BookingItem[];
  selectedBooking: BookingItem | null;
  loading: boolean;
  bookingsLoading: boolean;
  error: string | null;
  bookingsError: string | null;
  bookingsStats: BookingStats;
  pagination: BookingPagination;
  filters: BookingFilters;
  initialized: boolean;
  initialize: () => Promise<void>;
  fetchBookings: (
    filters?: BookingFilters,
    pagination?: { page?: number; pageSize?: number }
  ) => Promise<void>;
  fetchBookingById: (id: string) => Promise<BookingItem | null>;
  createBooking: (data: Record<string, unknown>) => Promise<BookingItem>;
  updateBooking: (id: string, data: Record<string, unknown>) => Promise<BookingItem | null>;
  deleteBooking: (id: string) => Promise<void>;
  approveBooking: (id: string, adminNotes?: string) => Promise<BookingItem | null>;
  rejectBooking: (
    id: string,
    rejectionReason: string,
    adminNotes?: string
  ) => Promise<BookingItem | null>;
  fetchStats: () => Promise<void>;
  setFilters: (filters: BookingFilters) => void;
  setPage: (page: number) => void;
  setSelectedBooking: (booking: BookingItem | null) => void;
  clearError: () => void;
}

export const useBookingStore = create<BookingStoreState>((set, get) => ({
  bookings: [],
  selectedBooking: null,
  loading: false,
  bookingsLoading: false,
  error: null,
  bookingsError: null,
  bookingsStats: { total: 0, by_status: {}, by_service_type: {} },
  pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
  filters: {},
  initialized: false,

  initialize: async () => {
    await get().fetchBookings(get().filters, {
      page: get().pagination.page,
      pageSize: get().pagination.pageSize,
    });
    set({ initialized: true });
  },

  fetchBookings: async (filtersArg, paginationArg) => {
    const activeFilters = filtersArg !== undefined ? filtersArg : get().filters;
    const page = paginationArg?.page ?? get().pagination.page ?? 1;
    const pageSize = paginationArg?.pageSize ?? get().pagination.pageSize ?? 20;

    set({ loading: true, bookingsLoading: true, error: null, bookingsError: null });
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('pageSize', String(pageSize));
      if (activeFilters?.search) params.set('search', activeFilters.search);
      if (activeFilters?.status) params.set('status', activeFilters.status);
      if (activeFilters?.service_type) params.set('service_type', activeFilters.service_type);
      if (activeFilters?.date_from) params.set('date_from', activeFilters.date_from);
      if (activeFilters?.date_to) params.set('date_to', activeFilters.date_to);

      const res = await fetch(`/api/admin/bookings?${params.toString()}`, {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        // Keep current bookings intact on auth/401 instead of crashing the dashboard view
        const msg = extractErrorMessage(json, `Unable to load bookings (HTTP ${res.status})`);
        set({
          loading: false,
          bookingsLoading: false,
          error: res.status === 401 ? null : msg,
          bookingsError: res.status === 401 ? null : msg,
        });
        return;
      }

      const payload = json?.data ?? json ?? {};
      const rawList = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
        ? payload.data
        : [];
      const list = rawList.map((item: Record<string, unknown>) => normalizeBooking(item));
      const total = typeof payload?.total === 'number' ? payload.total : list.length;
      const totalPages =
        typeof payload?.totalPages === 'number'
          ? payload.totalPages
          : Math.max(1, Math.ceil(total / pageSize));

      set({
        bookings: list,
        bookingsStats: computeStats(list),
        pagination: { page, pageSize, total, totalPages },
        loading: false,
        bookingsLoading: false,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load bookings';
      set({
        loading: false,
        bookingsLoading: false,
        error: msg,
        bookingsError: msg,
      });
    }
  },

  fetchBookingById: async (id: string) => {
    try {
      const res = await fetch(`/api/admin/bookings/${encodeURIComponent(id)}`, {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json().catch(() => null);
        const raw = json?.data ?? json;
        if (raw && typeof raw === 'object') {
          const booking = normalizeBooking(raw as Record<string, unknown>);
          set({ selectedBooking: booking });
          return booking;
        }
      }
    } catch {
      // Fallback to in-memory item below
    }
    const local = get().bookings.find((b) => b.id === id) || null;
    if (local) set({ selectedBooking: local });
    return local;
  },

  createBooking: async (data) => {
    const res = await fetch('/api/admin/bookings', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(extractErrorMessage(json, 'Failed to create booking'));
    }
    const created = normalizeBooking((json?.data ?? data) as Record<string, unknown>);
    set((s) => {
      const next = [created, ...s.bookings];
      return {
        bookings: next,
        bookingsStats: computeStats(next),
        pagination: { ...s.pagination, total: next.length },
      };
    });
    return created;
  },

  updateBooking: async (id, data) => {
    const res = await fetch(`/api/admin/bookings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(extractErrorMessage(json, 'Failed to update booking'));
    }
    const existing = get().bookings.find((b) => b.id === id) || {};
    const updated = normalizeBooking({
      ...existing,
      ...data,
      ...((json?.data && typeof json.data === 'object' ? json.data : {}) as Record<string, unknown>),
      id,
    });
    set((s) => {
      const next = s.bookings.map((b) => (b.id === id ? updated : b));
      return {
        bookings: next,
        selectedBooking: s.selectedBooking?.id === id ? updated : s.selectedBooking,
        bookingsStats: computeStats(next),
      };
    });
    return updated;
  },

  deleteBooking: async (id) => {
    const res = await fetch(`/api/admin/bookings/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'same-origin',
    });
    if (!res.ok && res.status !== 204 && res.status !== 404) {
      const json = await res.json().catch(() => null);
      throw new Error(extractErrorMessage(json, 'Failed to delete booking'));
    }
    set((s) => {
      const next = s.bookings.filter((b) => b.id !== id);
      return {
        bookings: next,
        selectedBooking: s.selectedBooking?.id === id ? null : s.selectedBooking,
        bookingsStats: computeStats(next),
        pagination: { ...s.pagination, total: next.length },
      };
    });
  },

  approveBooking: async (id, adminNotes) => {
    const res = await fetch(`/api/admin/bookings/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ admin_notes: adminNotes }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(extractErrorMessage(json, 'Failed to approve booking'));
    }
    const existing = get().bookings.find((b) => b.id === id) || {};
    const updated = normalizeBooking({
      ...existing,
      status: 'approved',
      admin_notes: adminNotes ?? existing.admin_notes,
      ...((json?.data && typeof json.data === 'object' ? json.data : {}) as Record<string, unknown>),
      id,
    });
    set((s) => {
      const next = s.bookings.map((b) => (b.id === id ? updated : b));
      return {
        bookings: next,
        selectedBooking: s.selectedBooking?.id === id ? updated : s.selectedBooking,
        bookingsStats: computeStats(next),
      };
    });
    return updated;
  },

  rejectBooking: async (id, rejectionReason, adminNotes) => {
    const res = await fetch(`/api/admin/bookings/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rejection_reason: rejectionReason, admin_notes: adminNotes }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(extractErrorMessage(json, 'Failed to reject booking'));
    }
    const existing = get().bookings.find((b) => b.id === id) || {};
    const updated = normalizeBooking({
      ...existing,
      status: 'rejected',
      rejection_reason: rejectionReason,
      admin_notes: adminNotes ?? existing.admin_notes,
      ...((json?.data && typeof json.data === 'object' ? json.data : {}) as Record<string, unknown>),
      id,
    });
    set((s) => {
      const next = s.bookings.map((b) => (b.id === id ? updated : b));
      return {
        bookings: next,
        selectedBooking: s.selectedBooking?.id === id ? updated : s.selectedBooking,
        bookingsStats: computeStats(next),
      };
    });
    return updated;
  },

  fetchStats: async () => {
    set((s) => ({ bookingsStats: computeStats(s.bookings) }));
  },

  setFilters: (filters) => set({ filters }),

  setPage: (page) =>
    set((s) => ({ pagination: { ...s.pagination, page } })),

  setSelectedBooking: (selectedBooking) => set({ selectedBooking }),

  clearError: () => set({ error: null, bookingsError: null }),
}));
