import { createDemoBackend } from './demoBackend';
import { createSupabaseBackend } from './supabaseBackend';
import type { Backend } from './types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** Supabase 주소와 키가 있으면 실제 백엔드, 없으면 데모 백엔드 */
export const backend: Backend = url && anonKey ? createSupabaseBackend(url, anonKey) : createDemoBackend();

export * from './types';
