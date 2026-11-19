import { createSupabaseBackend } from './supabaseBackend';
import type { Backend } from './types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// 데모 모드는 없앴다 (2026-11-17). Supabase 값이 없으면 바로 알려준다.
if (!url || !anonKey) {
  throw new Error('app/.env에 EXPO_PUBLIC_SUPABASE_URL과 EXPO_PUBLIC_SUPABASE_ANON_KEY를 넣어 주세요 (docs/setup.md)');
}

export const backend: Backend = createSupabaseBackend(url, anonKey);

export * from './types';
