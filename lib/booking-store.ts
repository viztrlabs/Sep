'use client';

import { create } from 'zustand';

export const useBookingStore = create<any>((set) => ({
  bookings: [],
  loading: false,
  error: null,
  pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
  filters: {},
  fetchBookings: async () => {},
  createBooking: async (b: any) => set((s: any) => ({ bookings: [b, ...s.bookings] })),
  updateBooking: async () => {},
  deleteBooking: async (id: string) => set((s: any) => ({ bookings: s.bookings.filter((b: any) => b.id !== id) })),
  approveBooking: async () => {},
  rejectBooking: async () => {},
  setFilters: (filters: any) => set({ filters }),
  setPage: (page: number) => set((s: any) => ({ pagination: { ...s.pagination, page } })),
}));
