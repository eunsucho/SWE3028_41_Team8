import type { AnalysisResult, Change } from '@/domain/items';
import type { SpotKey } from '@/capture/spots';
import type { CatalogRows } from './catalog';

export type ObservationStatus = 'uploaded' | 'processing' | 'done' | 'error';
export type ErrorCode = 'quality_low' | 'not_scalp' | 'server_error';

/** observations 표 한 행 (supabase/migrations/0001_init.sql) */
export type Observation = {
  id: string;
  user_id: string;
  created_at: string;
  image_path: string;
  status: ObservationStatus;
  error_code: ErrorCode | null;
  washed_hours_ago: number | null;
  tags: string[];
  experiment_id: string | null;
  result: AnalysisResult | null;
  model_version: string | null;
  prev_observation_id: string | null;
  changes: Partial<Record<string, Change>>;
  condition_match: boolean | null;
  /** 찍은 자리 (DB 기본값 'crown') */
  site?: string | null;
  /** 정밀 촬영이면 자리별 기록. DB에는 없고 domain/spots가 묶을 때 채운다 (이때 result는 종합) */
  spots?: Partial<Record<SpotKey, Observation>>;
};

export type Session = { userId: string; email: string | null; accessToken: string };

export type Consent = {
  terms: boolean;
  privacy: boolean;
  sensitive_image: boolean;
  non_medical: boolean;
  push: boolean;
  agreed_at: string;
};

export type Profile = {
  id: string; nickname: string | null; concerns: string[]; consent: Partial<Consent>;
  /** 촬영 알림 설정 (domain/experiment readReminderPrefs로 읽는다) */
  notification_prefs?: unknown;
};

export type NewObservation = {
  imageUri: string;
  /** 찍은 자리. 없으면 정수리 */
  site?: SpotKey;
  washedHoursAgo: number;
  tags: string[];
  /** 넣지 않으면 오늘이 기간 안에 드는 진행 중 해보기에 자동으로 들어간다. null이면 어디에도 안 넣는다 */
  experimentId?: string | null;
  /** 촬영 직후 두피 판정에서 "이 사진으로 선택"했다 → 본 분석에서 두피 판정으로 다시 막지 않는다 */
  keepAnyway?: boolean;
};

export type ChangeType = 'shampoo' | 'habit' | 'add_product' | 'custom';
export type ExperimentState = 'running' | 'finished' | 'stopped';

/** experiments 표 한 행 */
export type Experiment = {
  id: string;
  user_id: string;
  title: string;
  change_type: ChangeType;
  product_name: string | null;
  start_at: string; // YYYY-MM-DD
  end_at: string; // YYYY-MM-DD
  schedule_days: number[]; // 0=일 ... 6=토
  status: ExperimentState;
  created_at: string;
};

export type NewExperiment = {
  title: string;
  change_type: ChangeType;
  product_name?: string | null;
  start_at: string;
  end_at: string;
  schedule_days: number[];
};

export type ExperimentDetail = {
  experiment: Experiment;
  /** 이 실험의 촬영 기록 (기준 기록 포함, 오래된 순). 기준이 시작 전 기록이면 맨 앞에 붙는다 */
  observations: Observation[];
  /** 기준 기록 (보통 1개, pickBaseline). 예전 방식으로 시작한 해보기는 같은 날 찍은 2개 */
  baselineIds: string[];
};

/** 화면은 이 인터페이스만 쓴다. */
export interface Backend {
  readonly kind: 'supabase';
  getSession(): Promise<Session | null>;
  onAuthChange(cb: (s: Session | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  /** 'confirm_email'이면 메일함의 인증 링크를 눌러야 로그인된다 */
  signUp(email: string, password: string): Promise<'signed_in' | 'confirm_email'>;
  signOut(): Promise<void>;
  /** 카카오 로그인 (Supabase에 카카오 키를 설정한 경우만). 취소하면 false */
  signInWithKakao?(): Promise<boolean>;
  /** 로그인 뒤 앱으로 돌아온 주소로 로그인 마무리 (토큰 없으면 false) */
  completeOAuthRedirect?(url: string): Promise<boolean>;
  getProfile(): Promise<Profile | null>;
  updateProfile(patch: Partial<Omit<Profile, 'id'>>): Promise<void>;
  /** 사진 업로드 → 관측 행 생성 → 분석 요청까지 한 번에 */
  createObservation(input: NewObservation): Promise<Observation>;
  /** 분석 실패 후 다시 시도 */
  /** 분석을 다시 한다. keepAnyway = 두피가 아니라고 나온 사진을 그대로 분석 ("이 사진으로 계속") */
  retryAnalysis(id: string, opts?: { keepAnyway?: boolean }): Promise<void>;
  getObservation(id: string): Promise<Observation | null>;
  /** 촬영마다 하나 (정밀 촬영은 종합 결과). 최근 순 */
  listObservations(limit?: number): Promise<Observation[]>;
  /** 자리마다 한 행 그대로 (상세·영수증·분석 화면). limit = 촬영 수 */
  listSpotRecords(limit?: number): Promise<Observation[]>;
  subscribeObservation(id: string, cb: (o: Observation) => void): () => void;
  /** 화면에 띄울 수 있는 이미지 주소 (비공개 버킷은 서명된 URL) */
  imageUrl(path: string): Promise<string | null>;

  /** 기록 하나와 그 사진·히트맵 삭제 */
  deleteObservation(id: string): Promise<void>;
  /** 내 기록·사진·실험 전부 삭제 (계정은 남는다) */
  deleteAllMyData(): Promise<void>;

  listExperiments(): Promise<Experiment[]>;
  createExperiment(input: NewExperiment): Promise<Experiment>;
  /** endAt을 주면 끝나는 날도 그날로 바꾼다 (새 제품으로 바꿀 때) */
  setExperimentStatus(id: string, status: ExperimentState, endAt?: string): Promise<void>;
  getExperimentDetail(id: string): Promise<ExperimentDetail | null>;

  /** 성분·제품·유형별 추천 (Supabase 카탈로그 표, 로그인 없이도 읽힌다) */
  getCatalog(): Promise<CatalogRows>;

  /** 사용성 테스트용 행동 기록. 실패해도 앱 흐름은 막지 않는다 */
  track(name: string, props?: Record<string, string | number | boolean | null>): void;
}
