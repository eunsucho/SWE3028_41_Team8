import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { AppState, Platform } from 'react-native';

import { analyzeOnDevice, setModelFallbackListener } from '@/analysis';
import { processOnDevice, type ResultPatch } from '@/analysis/pipeline';
import { requestAnalysis } from '@/api/modelServer';
import { parseAuthUrl } from '@/domain/authUrl';
import { addDays, BASELINE_LOOKBACK_DAYS, parseLocalDate, pickBaseline, toLocalDateString } from '@/domain/experiment';
import { base64ToArrayBuffer, newId, prepareForUpload } from './image';
import type { CatalogRows } from './catalog';
import type { Backend, Experiment, NewObservation, Observation, Profile, ReportShare, SalonClient, SalonClientRow, Session } from './types';

const BUCKET = 'scalp';
// 분석 위치: device(기본, 폰 안) | server(예비, FastAPI 모델 서버). docs/adr/0008
const ANALYSIS = process.env.EXPO_PUBLIC_ANALYSIS === 'server' ? 'server' : 'device';
/** DB가 쓰기를 거절함 (0004 마이그레이션 전) */
const isPermissionDenied = (e: unknown) => (e as { code?: string } | null)?.code === '42501';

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

  // 폰 모델 한 형식이 실패해 다른 형식으로 넘어가면 그 이유를 남긴다 (assets/models/ordinal_hairmix.json)
  setModelFallbackListener(({ from, to, message }) => {
    sb.from('events').insert({ name: 'model_fallback', props: { from, to, message: message.slice(0, 900) } }).then(() => {}, () => {});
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

  /** 오늘이 기간 안에 드는 진행 중 해보기 (없거나 못 읽으면 null: 기록 저장은 막지 않는다) */
  async function runningExperimentId(): Promise<string | null> {
    const today = toLocalDateString(new Date());
    const { data, error } = await sb.from('experiments').select('id')
      .eq('status', 'running').lte('start_at', today).gte('end_at', today)
      .order('created_at', { ascending: false }).limit(1);
    return error ? null : ((data?.[0]?.id as string | undefined) ?? null);
  }

  async function updateResult(id: string, patch: ResultPatch) {
    const { error } = await sb.from('observations').update(patch).eq('id', id);
    if (error) throw error;
  }

  /** 카카오 로그인 뒤 돌아온 주소(#access_token=…)로 로그인 상태 저장. 토큰이 없으면 false */
  async function completeOAuthRedirect(url: string): Promise<boolean> {
    const parsed = parseAuthUrl(url);
    if (parsed.kind === 'error') throw new Error(parsed.message);
    if (parsed.kind === 'none') return false;
    const set = await sb.auth.setSession({ access_token: parsed.accessToken, refresh_token: parsed.refreshToken });
    if (set.error) throw set.error;
    return true;
  }

  // 사진 주소(서명된 URL) 저장소: 사진 경로 → 주소·만료 시각
  const SIGNED_URL_SECONDS = 60 * 60 * 6;
  const signedUrls = new Map<string, { url: string; expires: number }>();

  /** 폰 안 분석을 뒤에서 돌린다. 화면은 실시간 구독으로 결과를 받는다 */
  function runOnDevice(obs: Pick<Observation, 'id' | 'user_id' | 'created_at' | 'image_path' | 'washed_hours_ago'>, imageUri: string) {
    processOnDevice(obs.washed_hours_ago, {
      analyze: () => analyzeOnDevice(imageUri),
      getPreviousDone: async () => {
        const { data, error } = await sb.from('observations').select('id, result, washed_hours_ago')
          .eq('user_id', obs.user_id).eq('status', 'done').lt('created_at', obs.created_at)
          .order('created_at', { ascending: false }).limit(1).maybeSingle();
        if (error) throw error;
        return data as Pick<Observation, 'id' | 'result' | 'washed_hours_ago'> | null;
      },
      update: (patch) => updateResult(obs.id, patch),
    }).catch(async (e) => {
      // 결과 쓰기 권한이 아직 없으면 예비 서버로 넘긴다
      if (isPermissionDenied(e)) {
        await requestAnalysis({ observation_id: obs.id, image_path: obs.image_path }, await token()).catch(() => {});
        return;
      }
      // 폰 안 분석 실패 이유를 남긴다 (기록은 server_error가 됨). 원인을 기기 없이 events 표에서 볼 수 있게
      const message = e instanceof Error ? e.message : String(e);
      await sb.from('events').insert({ name: 'analysis_failed', props: { observation_id: obs.id, message: message.slice(0, 900) } })
        .then(() => {}, () => {});
    });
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
      // 카카오톡 앱으로 넘어갔다 오면 로그인 창 대신 사파리가 앱 주소를 열 수 있다 → 그 경우는 /auth/callback 화면이 마무리한다
      if (result.type !== 'success') return false;
      return completeOAuthRedirect(result.url);
    },

    completeOAuthRedirect,

    async signOut() {
      await sb.auth.signOut();
    },

    async getProfile() {
      const { data, error } = await sb.from('profiles').select('id, nickname, concerns, consent, salon_name, designer_name').maybeSingle();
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

      // 해보기 기간에 찍은 기록은 자동으로 그 해보기에 들어간다 (ADR 0011: 고르는 체크박스 없음)
      const experimentId = input.experimentId !== undefined ? input.experimentId : await runningExperimentId();
      const { data: row, error } = await sb
        .from('observations')
        .insert({ id, image_path: path, washed_hours_ago: input.washedHoursAgo, tags: input.tags,
                  experiment_id: experimentId })
        .select('*')
        .single();
      if (error) throw error;

      if (ANALYSIS === 'device') {
        runOnDevice(row as Observation, input.imageUri);
      } else {
        // 분석 요청이 실패해도 사진과 기록은 이미 저장됐다 → 분석 중 화면에서 다시 시도하게 한다
        await requestAnalysis({ observation_id: id, image_path: path }, data.session.access_token).catch(() => {});
      }
      return row as Observation;
    },

    async retryAnalysis(id) {
      const obs = await getObservation(id);
      if (!obs) throw new Error('기록을 찾을 수 없어요');
      if (ANALYSIS === 'server') {
        await requestAnalysis({ observation_id: id, image_path: obs.image_path }, await token());
        return;
      }
      // 다시 시도는 찍은 파일이 폰에 없을 수 있어 저장소 사진으로 분석한다
      const { data: signed, error } = await sb.storage.from(BUCKET).createSignedUrl(obs.image_path, 10 * 60);
      if (error) throw error;
      runOnDevice(obs, signed.signedUrl);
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
      // 같은 사진은 같은 주소를 다시 쓴다: 매번 새 주소를 받으면 사진을 다시 내려받느라 깜빡이고, 실패하면 빈칸이 된다
      const hit = signedUrls.get(path);
      if (hit && hit.expires > Date.now()) return hit.url;
      for (let attempt = 0; attempt < 2; attempt++) {
        const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
        if (!error && data?.signedUrl) {
          // 만료 10분 전까지만 재사용
          signedUrls.set(path, { url: data.signedUrl, expires: Date.now() + (SIGNED_URL_SECONDS - 600) * 1000 });
          return data.signedUrl;
        }
      }
      return null;
    },

    async listSalonClients() {
      const [clients, visits] = await Promise.all([
        sb.from('salon_clients').select('id, phone, name, consent_at, created_at'),
        sb.from('observations').select('client_id, created_at').not('client_id', 'is', null).eq('status', 'done'),
      ]);
      if (clients.error) throw clients.error;
      if (visits.error) throw visits.error;
      const by = new Map<string, { n: number; last: string | null }>();
      for (const v of (visits.data ?? []) as { client_id: string; created_at: string }[]) {
        const cur = by.get(v.client_id) ?? { n: 0, last: null };
        by.set(v.client_id, { n: cur.n + 1, last: !cur.last || v.created_at > cur.last ? v.created_at : cur.last });
      }
      const rows: SalonClientRow[] = ((clients.data ?? []) as SalonClient[]).map((c) => ({
        ...c, visits: by.get(c.id)?.n ?? 0, last_visit_at: by.get(c.id)?.last ?? null,
      }));
      return rows.sort((a, b) => (b.last_visit_at ?? b.created_at).localeCompare(a.last_visit_at ?? a.created_at));
    },

    async getSalonClient(id) {
      const { data: client, error } = await sb.from('salon_clients').select('id, phone, name, consent_at, created_at').eq('id', id).maybeSingle();
      if (error) throw error;
      if (!client) return null;
      const obs = await sb.from('observations').select('*').eq('client_id', id).eq('status', 'done').order('created_at', { ascending: true }).limit(50);
      if (obs.error) throw obs.error;
      const observations = (obs.data ?? []) as Observation[];
      const ids = observations.map((o) => o.id);
      let shareRows: ReportShare[] = [];
      if (ids.length) {
        const sr = await sb.from('report_shares').select('token, observation_id, designer_note, next_visit_on, created_at, open_count')
          .in('observation_id', ids).is('revoked_at', null).order('created_at', { ascending: false });
        if (sr.error) throw sr.error;
        shareRows = (sr.data ?? []) as ReportShare[];
      }
      return { client: client as SalonClient, observations, shares: shareRows };
    },

    async sendSalonReport(input) {
      const { data, error } = await sb.rpc('send_salon_report', {
        p_observation: input.observationId,
        p_phone: input.phone,
        p_name: input.name,
        p_note: input.note,
        p_next_visit: input.nextVisitOn,
      });
      if (error) throw new Error(error.message);
      return data as string;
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

    async getCatalog() {
      const [ing, prod, rec, con] = await Promise.all([
        sb.from('ingredients').select('key, name, name_en, kind, symptoms, short, what, grade, evidence, caution, pharmacy, doi, sort, verdict, strength').order('sort'),
        sb.from('products').select('id, brand, name, full_ingredients, product_ingredients(ingredient_key)').eq('active', true).order('id'),
        sb.from('recommendations').select('scalp_type, focus, ingredient_keys, start_step, message'),
        sb.from('concerns').select('key, label, scalp_types, judge, fallback, needs_dandruff, sort, concern_ingredients(ingredient_key, role)').order('sort'),
      ]);
      const err = ing.error ?? prod.error ?? rec.error;
      if (err) throw err;
      return {
        ingredients: ing.data ?? [], products: prod.data ?? [], recommendations: rec.data ?? [],
        concerns: con.error ? [] : (con.data ?? []), // 고민 표를 못 읽으면 예비본 고민 목록
      } as CatalogRows;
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
      const experiment = exp.data as Experiment;
      const start = parseLocalDate(experiment.start_at);
      const [obs, pre, legacy] = await Promise.all([
        sb.from('observations').select('*').eq('experiment_id', id).order('created_at', { ascending: true }),
        // 기준 후보: 시작일 포함 이전 7일 안의 기록 (다른 해보기에 들어간 기록도 된다)
        sb.from('observations').select('*')
          .gte('created_at', addDays(start, -BASELINE_LOOKBACK_DAYS).toISOString())
          .lt('created_at', addDays(start, 1).toISOString()),
        // 예전 방식(같은 날 두 장 찍은 기준 사진)으로 시작한 해보기는 그대로 둔다
        sb.from('experiment_baselines').select('observation_id').eq('experiment_id', id),
      ]);
      if (obs.error) throw obs.error;
      if (pre.error) throw pre.error;
      if (legacy.error) throw legacy.error;
      const during = (obs.data ?? []) as Observation[];
      const legacyIds = (legacy.data ?? []).map((b) => b.observation_id as string);
      if (legacyIds.length) return { experiment, observations: during, baselineIds: legacyIds };

      const before = ((pre.data ?? []) as Observation[]).filter((o) => o.experiment_id !== id);
      const base = pickBaseline(experiment.start_at, before, during);
      return {
        experiment,
        observations: base && base.experiment_id !== id ? [base, ...during] : during,
        baselineIds: base ? [base.id] : [],
      };
    },
  };
}
