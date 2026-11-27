'use client';

import { create } from 'zustand';
import { maskSecret } from '@/lib/utils';

export { maskSecret };

export interface CredentialField {
  key: string;
  label: string;
  value: string;
  category?: string;
  description?: string;
  secret?: boolean;
  [key: string]: any;
}

export const useCredentialsStore = create<any>((set, get) => ({
  credentials: [] as CredentialField[],
  getCredential: (key: string) => {
    const found = get().credentials.find((c: CredentialField) => c.key === key);
    return found?.value || '';
  },
  setCredential: (key: string, value: string) =>
    set((s: any) => {
      const exists = s.credentials.some((c: CredentialField) => c.key === key);
      return {
        credentials: exists
          ? s.credentials.map((c: CredentialField) => (c.key === key ? { ...c, value } : c))
          : [...s.credentials, { key, label: key, value }],
      };
    }),
  resetCredential: (key: string) =>
    set((s: any) => ({
      credentials: s.credentials.map((c: CredentialField) => (c.key === key ? { ...c, value: '' } : c)),
    })),
}));
