'use client';

import { create } from 'zustand';

export type KnowledgeChunk = Record<string, any>;
export type EscalationTicket = Record<string, any>;

export const useKnowledgeStore = create<any>((set) => ({
  chunks: [] as KnowledgeChunk[],
  tickets: [] as EscalationTicket[],
  addChunk: (c: any) => set((s: any) => ({ chunks: [c, ...s.chunks] })),
  updateChunk: (id: string, patch: any) =>
    set((s: any) => ({ chunks: s.chunks.map((c: any) => (c.id === id ? { ...c, ...patch } : c)) })),
  deleteChunk: (id: string) => set((s: any) => ({ chunks: s.chunks.filter((c: any) => c.id !== id) })),
  resolveTicket: (id: string) =>
    set((s: any) => ({ tickets: s.tickets.map((t: any) => (t.id === id ? { ...t, status: 'resolved' } : t)) })),
  deleteTicket: (id: string) => set((s: any) => ({ tickets: s.tickets.filter((t: any) => t.id !== id) })),
}));
