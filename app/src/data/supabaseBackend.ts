import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, processLock, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { requestAnalysis } from '@/api/modelServer';
import { base64ToArrayBuffer, newId, prepareForUpload } from './image';
import type { Backend, NewObservation, Observation, Profile, Session } from './types';

const BUCKET = 'scalp';

export function createSupabaseBackend(url: string, anonKey: string): Backend {
  const sb: SupabaseClient = createClient(url, anonKey, {
    auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, lock: processLock },
  });

  // 앱이 앞에 있을 때만 토큰 자동 갱신 (Supabase 권장 설정)
  AppState.addEventListener('change', (state) => {
    if (state === 'active') sb.auth.startAutoRefresh();
    else sb.auth.stopAutoRefresh();
  });

  const toSession = (s: { user: { id: string; email?: string }; access_token: string } | null): Session | null =>
    s ? { userId: s.user.id, email: s.user.email ?? null, accessToken: s.access_token } : null;

  async function token(): Promise<string> {
    const { data } = await sb.auth.getSession();
    if (!data.session) throw new Error('로그인이 필요해요');
    return data.session.access_token;
  }

  async function getObservation(id: string): Promise<Observation | null> {
    const { data, error } = await sb.from('observations').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data as Observation | null;
  }

  return {
    kind: 'supabase',

    async getSession() {
      const { data } = await sb.auth.getSession();
      return toSession(data.session);
    },

    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((_event, session) => cb(toSession(session)));
      return () => data.subscription.unsubscribe();
    },

    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },

    async signUp(email, password) {
      const { data, error } = await sb.auth.signUp({ email, password });
      if (error) throw error;
      return data.session ? 'signed_in' : 'confirm_email';
    },

    async signOut() {
      await sb.auth.signOut();
    },

    async getProfile() {
      const { data, error } = await sb.from('profiles').select('id, nickname, concerns, consent').maybeSingle();
      if (error) throw error;
      return data as Profile | null;
    },

    async updateProfile(patch) {
      const { data } = await sb.auth.getSession();
      if (!data.session) throw new Error('로그인이 필요해요');
      const { error } = await sb.from('profiles').update(patch).eq('id', data.session.user.id);
      if (error) throw error;
    },

    async createObservation(input: NewObservation) {
      const { data } = await sb.auth.getSession();
      if (!data.session) throw new Error('로그인이 필요해요');
      const userId = data.session.user.id;
      const id = newId();
      const path = `${userId}/${id}/original.jpg`;

      const img = await prepareForUpload(input.imageUri);
      const up = await sb.storage.from(BUCKET).upload(path, base64ToArrayBuffer(img.base64), { contentType: 'image/jpeg' });
      if (up.error) throw up.error;

      const { data: row, error } = await sb
        .from('observations')
        .insert({ id, image_path: path, washed_hours_ago: input.washedHoursAgo, tags: input.tags,
                  experiment_id: input.experimentId ?? null })
        .select('*')
        .single();
      if (error) throw error;

      // 분석 요청이 실패해도 사진과 기록은 이미 저장됐다 → 분석 중 화면에서 다시 시도하게 한다
      await requestAnalysis({ observation_id: id, image_path: path }, data.session.access_token).catch(() => {});
      return row as Observation;
    },

    async retryAnalysis(id) {
      const obs = await getObservation(id);
      if (!obs) throw new Error('기록을 찾을 수 없어요');
      await requestAnalysis({ observation_id: id, image_path: obs.image_path }, await token());
    },

    getObservation,

    async listObservations(limit = 50) {
      const { data, error } = await sb.from('observations').select('*').order('created_at', { ascending: false }).limit(limit);
      if (error) throw error;
      return (data ?? []) as Observation[];
    },

    subscribeObservation(id, cb) {
      const channel = sb
        .channel(`observation-${id}`)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'observations', filter: `id=eq.${id}` },
            (payload) => cb(payload.new as Observation))
        .subscribe();
      return () => {
        sb.removeChannel(channel);
      };
    },

    async imageUrl(path) {
      const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(path, 60 * 60);
      return error ? null : data.signedUrl;
    },
  };
}
