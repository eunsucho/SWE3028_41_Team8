import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { AppState, Platform } from 'react-native';

import { requestAnalysis } from '@/api/modelServer';
import { parseAuthUrl } from '@/domain/authUrl';
import { base64ToArrayBuffer, newId, prepareForUpload } from './image';
import type { Backend, Experiment, NewObservation, Observation, Profile, Session } from './types';

const BUCKET = 'scalp';

export function createSupabaseBackend(url: string, anonKey: string): Backend {
  const sb: SupabaseClient = createClient(url, anonKey, {
    // 웹은 OAuth로 돌아온 주소의 토큰을 라이브러리가 직접 읽는다
    auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: Platform.OS === 'web' },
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

  async function userId(): Promise<string> {
    const { data } = await sb.auth.getSession();
    if (!data.session) throw new Error('로그인이 필요해요');
    return data.session.user.id;
  }

  /** {user}/{obs}/ 폴더의 사진·히트맵을 모두 지운다 */
  async function removeFolder(folder: string) {
    const { data: files } = await sb.storage.from(BUCKET).list(folder);
    if (files?.length) await sb.storage.from(BUCKET).remove(files.map((f) => `${folder}/${f.name}`));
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

    async signInWithKakao() {
      if (Platform.OS === 'web') {
        const { error } = await sb.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo: window.location.origin } });
        if (error) throw error;
        return true; // 페이지가 카카오로 넘어간다
      }
      // 앱: 브라우저로 카카오 로그인 → dupilog://auth/callback(Expo Go는 exp://…/--/auth/callback)으로 돌아와 토큰 저장
      const redirectTo = Linking.createURL('auth/callback');
      const { data, error } = await sb.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo, skipBrowserRedirect: true } });
      if (error) throw error;
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') return false;
      const parsed = parseAuthUrl(result.url);
      if (parsed.kind === 'error') throw new Error(parsed.message);
      if (parsed.kind === 'none') return false;
      const set = await sb.auth.setSession({ access_token: parsed.accessToken, refresh_token: parsed.refreshToken });
      if (set.error) throw set.error;
      return true;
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

      if (input.baseline && input.experimentId) {
        const link = await sb.from('experiment_baselines').insert({ experiment_id: input.experimentId, observation_id: id });
        if (link.error) throw link.error;
      }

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

    async deleteObservation(id) {
      const uid = await userId();
      await removeFolder(`${uid}/${id}`);
      const { error } = await sb.from('observations').delete().eq('id', id);
      if (error) throw error;
    },

    async deleteAllMyData() {
      const uid = await userId();
      const { data: rows, error } = await sb.from('observations').select('id');
      if (error) throw error;
      for (const r of rows ?? []) await removeFolder(`${uid}/${r.id}`);
      const del = await sb.from('observations').delete().eq('user_id', uid);
      if (del.error) throw del.error;
      const delExp = await sb.from('experiments').delete().eq('user_id', uid);
      if (delExp.error) throw delExp.error;
      await sb.from('events').delete().eq('user_id', uid);
    },

    track(name, props = {}) {
      sb.from('events').insert({ name, props }).then(() => {}, () => {});
    },

    async listExperiments() {
      const { data, error } = await sb.from('experiments')
        .select('id, user_id, title, change_type, product_name, start_at, end_at, schedule_days, status, created_at')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Experiment[];
    },

    async createExperiment(input) {
      const { data, error } = await sb.from('experiments')
        .insert({ ...input, product_name: input.product_name ?? null })
        .select('id, user_id, title, change_type, product_name, start_at, end_at, schedule_days, status, created_at')
        .single();
      if (error) throw error;
      return data as Experiment;
    },

    async setExperimentStatus(id, status) {
      const { error } = await sb.from('experiments').update({ status }).eq('id', id);
      if (error) throw error;
    },

    async getExperimentDetail(id) {
      const exp = await sb.from('experiments')
        .select('id, user_id, title, change_type, product_name, start_at, end_at, schedule_days, status, created_at')
        .eq('id', id).maybeSingle();
      if (exp.error) throw exp.error;
      if (!exp.data) return null;
      const [obs, base] = await Promise.all([
        sb.from('observations').select('*').eq('experiment_id', id).order('created_at', { ascending: true }),
        sb.from('experiment_baselines').select('observation_id').eq('experiment_id', id),
      ]);
      if (obs.error) throw obs.error;
      if (base.error) throw base.error;
      return {
        experiment: exp.data as Experiment,
        observations: (obs.data ?? []) as Observation[],
        baselineIds: (base.data ?? []).map((b) => b.observation_id as string),
      };
    },
  };
}
