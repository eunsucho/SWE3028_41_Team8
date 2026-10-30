/**
 * Supabase 없이 화면 흐름을 확인하기 위한 데모 백엔드. 데이터는 앱이 꺼지면 사라진다.
 * 분석 결과는 모델 서버의 MockAnalyzer처럼 사진마다 정해진 가짜 값을 만든다.
 */
import { conditionMatch, expectedValue, judgeChange } from '@/domain/judge';
import { ITEM_ORDER, type AnalysisResult, type Change, type ItemKey, type ItemResult } from '@/domain/items';
import { newId } from './image';
import type { Backend, Experiment, Observation, Profile, Session } from './types';

const THRESHOLD = 0.3;
const DEMO_USER = '00000000-0000-4000-8000-000000000001';

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * 가짜 결과. centers를 주면 항목마다 그 점수 근처(±0.1)로, 없으면 사진마다 제각각.
 */
export function fakeResult(id: string, centers?: Partial<Record<ItemKey, number>>): AnalysisResult {
  const rand = seeded(hash(id));
  const items: Record<string, ItemResult> = {};
  for (const key of ITEM_ORDER) {
    // 항목마다 중심 단계를 하나 뽑고, 그 근처에 확률을 몰아준다 → 기록마다 변화가 보일 만큼 흩어진다
    const given = centers?.[key];
    const center = given != null ? Math.max(0, Math.min(3, given + (rand() - 0.5) * 0.2)) : rand() * 3;
    const raw = [0, 1, 2, 3].map((level) => Math.exp(-((level - center) ** 2) / 0.6));
    const total = raw.reduce((a, b) => a + b, 0);
    const probs = raw.map((x) => Math.round((x / total) * 1e4) / 1e4);
    probs[3] = Math.round((1 - probs[0] - probs[1] - probs[2]) * 1e4) / 1e4;
    items[key] = {
      probs,
      expected: expectedValue(probs),
      grade: probs.indexOf(Math.max(...probs)),
      reference_only: key === 'hair_loss',
    };
  }
  return {
    status: 'ok',
    model_version: 'demo-0.1',
    rule_version: 'type-rules-v0',
    quality: { focus: 0.6, brightness: 0.55, vignette: 0.3, passed: true, reason: null },
    crop: null,
    items,
    scalp_type: items.excess_sebum.grade >= 2 ? 'oily' : 'normal',
    heatmaps: {},
    confidence: 0.6,
    latency_ms: 1200,
  };
}

/** 데모 시연용: 실험 중 기록은 '바꾼 제품이 듣는' 이야기로 — 피지·각질·비듬이 기록마다 조금씩 줄어든다 */
const IMPROVING: ItemKey[] = ['excess_sebum', 'micro_keratin', 'dandruff'];
export function experimentCenters(experimentId: string, recordIndex: number): Partial<Record<ItemKey, number>> {
  const rand = seeded(hash(experimentId));
  const out: Partial<Record<ItemKey, number>> = {};
  for (const key of ITEM_ORDER) {
    const start = 0.8 + rand() * 1.6; // 시작 점수 0.8~2.4
    out[key] = IMPROVING.includes(key) ? Math.max(0, start - 0.25 * recordIndex) : start;
  }
  return out;
}

/** 데모 시연용: 음주한 날은 피지, 잠 못 잔 날은 비듬이 올라간다 (기록 탭 인사이트가 보이도록) */
export function withTagEffects(centers: Partial<Record<ItemKey, number>>, tags: string[]): Partial<Record<ItemKey, number>> {
  const out = { ...centers };
  const bump = (k: ItemKey, d: number) => (out[k] = Math.min(3, (out[k] ?? 1) + d));
  if (tags.includes('음주')) bump('excess_sebum', 0.9);
  if (tags.includes('수면 부족')) bump('dandruff', 0.7);
  return out;
}

export function createDemoBackend(): Backend {
  let session: Session | null = null;
  let profile: Profile = { id: DEMO_USER, nickname: null, concerns: [], consent: {} };
  const authListeners = new Set<(s: Session | null) => void>();
  const obsListeners = new Map<string, Set<(o: Observation) => void>>();
  const observations = new Map<string, Observation>();
  const images = new Map<string, string>(); // path -> 로컬 uri
  const experiments = new Map<string, Experiment>();
  const events: { name: string; props: object; at: string }[] = [];
  const baselines = new Map<string, Set<string>>(); // experiment id -> observation ids

  const setSession = (s: Session | null) => {
    session = s;
    authListeners.forEach((cb) => cb(s));
  };
  const update = (id: string, patch: Partial<Observation>) => {
    const next = { ...observations.get(id)!, ...patch };
    observations.set(id, next);
    obsListeners.get(id)?.forEach((cb) => cb(next));
  };

  function analyze(id: string) {
    update(id, { status: 'processing', error_code: null });
    setTimeout(() => {
      const obs = observations.get(id)!;
      let centers: Partial<Record<ItemKey, number>>;
      if (obs.experiment_id) {
        const isBase = baselines.get(obs.experiment_id)?.has(id) ?? false;
        const earlier = [...observations.values()].filter((o) => o.experiment_id === obs.experiment_id
          && o.created_at <= obs.created_at && o.id !== id && !baselines.get(obs.experiment_id!)?.has(o.id)).length;
        centers = experimentCenters(obs.experiment_id, isBase ? 0 : earlier + 1);
      } else {
        centers = experimentCenters(DEMO_USER, 0); // 평소 두피: 기록마다 비슷하게
      }
      centers = withTagEffects(centers, obs.tags);
      const result = fakeResult(id, centers);
      const prev = [...observations.values()]
        .filter((o) => o.status === 'done' && o.created_at < obs.created_at)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
      const changes: Record<string, Change> = {};
      if (prev?.result?.items) {
        for (const key of ITEM_ORDER) {
          const cur = result.items![key];
          const before = prev.result.items[key];
          if (cur && before && !cur.reference_only) changes[key] = judgeChange(before.expected, cur.expected, THRESHOLD);
        }
      }
      update(id, {
        status: 'done',
        result,
        model_version: result.model_version,
        prev_observation_id: prev?.id ?? null,
        changes,
        condition_match: prev ? conditionMatch(prev.washed_hours_ago, obs.washed_hours_ago) : null,
      });
    }, 2500);
  }

  return {
    kind: 'demo',
    async getSession() {
      return session;
    },
    onAuthChange(cb) {
      authListeners.add(cb);
      return () => authListeners.delete(cb);
    },
    async signIn(email) {
      setSession({ userId: DEMO_USER, email, accessToken: 'demo' });
    },
    async signUp(email) {
      setSession({ userId: DEMO_USER, email, accessToken: 'demo' });
      return 'signed_in';
    },
    async signOut() {
      setSession(null);
    },
    async getProfile() {
      return profile;
    },
    async updateProfile(patch) {
      profile = { ...profile, ...patch };
    },
    async createObservation(input) {
      const id = newId();
      const path = `${DEMO_USER}/${id}/original.jpg`;
      images.set(path, input.imageUri);
      const obs: Observation = {
        id,
        user_id: DEMO_USER,
        created_at: new Date().toISOString(),
        image_path: path,
        status: 'uploaded',
        error_code: null,
        washed_hours_ago: input.washedHoursAgo,
        tags: input.tags,
        experiment_id: input.experimentId ?? null,
        result: null,
        model_version: null,
        prev_observation_id: null,
        changes: {},
        condition_match: null,
      };
      observations.set(id, obs);
      if (input.baseline && input.experimentId) {
        if (!baselines.has(input.experimentId)) baselines.set(input.experimentId, new Set());
        baselines.get(input.experimentId)!.add(id);
      }
      setTimeout(() => analyze(id), 300);
      return obs;
    },
    async retryAnalysis(id) {
      analyze(id);
    },
    async getObservation(id) {
      return observations.get(id) ?? null;
    },
    async listObservations(limit = 50) {
      return [...observations.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
    },
    subscribeObservation(id, cb) {
      if (!obsListeners.has(id)) obsListeners.set(id, new Set());
      obsListeners.get(id)!.add(cb);
      return () => obsListeners.get(id)?.delete(cb);
    },
    async imageUrl(path) {
      return images.get(path) ?? null;
    },
    async deleteObservation(id) {
      const o = observations.get(id);
      if (o) images.delete(o.image_path);
      observations.delete(id);
      baselines.forEach((set) => set.delete(id));
    },
    async deleteAllMyData() {
      observations.clear();
      images.clear();
      experiments.clear();
      events.length = 0;
      baselines.clear();
    },
    track(name, props = {}) {
      events.push({ name, props, at: new Date().toISOString() });
    },
    async listExperiments() {
      return [...experiments.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async createExperiment(input) {
      const exp: Experiment = {
        id: newId(), user_id: DEMO_USER, title: input.title, change_type: input.change_type,
        product_name: input.product_name ?? null, start_at: input.start_at, end_at: input.end_at,
        schedule_days: input.schedule_days, status: 'running', created_at: new Date().toISOString(),
      };
      experiments.set(exp.id, exp);
      return exp;
    },
    async setExperimentStatus(id, status) {
      const exp = experiments.get(id);
      if (exp) experiments.set(id, { ...exp, status });
    },
    async getExperimentDetail(id) {
      const exp = experiments.get(id);
      if (!exp) return null;
      return {
        experiment: exp,
        observations: [...observations.values()].filter((o) => o.experiment_id === id)
          .sort((a, b) => a.created_at.localeCompare(b.created_at)),
        baselineIds: [...(baselines.get(id) ?? [])],
      };
    },
  };
}
