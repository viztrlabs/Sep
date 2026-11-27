import { createMockRepositoryFactorySync } from './mock-repositories';
import { createSupabaseRepositoryFactory } from './supabase-repositories';

export function createRepositoryFactory() {
  return createSupabaseRepositoryFactory();
}

export function getSupabaseRepository() {
  return createSupabaseRepositoryFactory();
}

export { createMockRepositoryFactorySync, createSupabaseRepositoryFactory };
