import { createSupabaseBackend } from './supabaseBackend';
import type { Backend } from './types';

import { SUPABASE_KEY, SUPABASE_URL } from './config';

export const backend: Backend = createSupabaseBackend(SUPABASE_URL, SUPABASE_KEY);

export * from './types';
