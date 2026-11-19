import { createSupabaseBackend } from './supabaseBackend';
import type { Backend } from './types';

// 두피로그 Supabase 프로젝트의 공개 주소·공개 키 (앱에 넣어 배포하는 값. 비밀 키 아님).
// 다른 Supabase 프로젝트를 쓰려면 EXPO_PUBLIC_SUPABASE_URL·EXPO_PUBLIC_SUPABASE_KEY로 바꾼다.
// (예전 이름 EXPO_PUBLIC_SUPABASE_ANON_KEY는 읽지 않는다: Expo 환경 변수에 잘못 들어간 값이 기본값을 덮어쓴 적이 있어서)
const DEFAULT_URL = 'https://uadosongjehhkfpjcawj.supabase.co';
const DEFAULT_KEY = 'sb_publishable_bpQclpQsR-nJc4XVnM8ZMA_30m7iwTP';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() || DEFAULT_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_KEY?.trim() || DEFAULT_KEY;

export const backend: Backend = createSupabaseBackend(url, anonKey);

export * from './types';
