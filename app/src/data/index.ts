import { createDemoBackend } from './demoBackend';
import { createSupabaseBackend } from './supabaseBackend';
import type { Backend } from './types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
// 시연용: Supabase가 설정돼 있어도 데모로 띄운다 (start-demo.cmd)
const forceDemo = process.env.EXPO_PUBLIC_DEMO === '1';

/** Supabase 주소와 키가 있으면 실제 백엔드, 없거나 데모 강제면 데모 백엔드 */
export const backend: Backend = !forceDemo && url && anonKey ? createSupabaseBackend(url, anonKey) : createDemoBackend();

export * from './types';
