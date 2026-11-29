import type { AnalysisResult, Change } from '@/domain/items';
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
  /** 미용실 모드에서 이 기록을 묶은 손님 (ADR 0014). 개인 기록은 null */
  client_id?: string | null;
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
  id: string;
  nickname: string | null;
  concerns: string[];
  consent: Partial<Consent>;
  /** 있으면 미용실 모드 (ADR 0014) */
  salon_name?: string | null;
  designer_name?: string | null;
};

// ───────────── 미용실 모드 (ADR 0014, 인계 docs/handoff-salon.md) ─────────────

/** salon_clients 한 행. 전화번호는 숫자만 */
export type SalonClient = { id: string; phone: string; name: string | null; consent_at: string | null; created_at: string };

/** S1 손님 목록 한 줄 */
export type SalonClientRow = SalonClient & { visits: number; last_visit_at: string | null };

/** 손님에게 보낸 링크 (report_shares 일부) */
export type ReportShare = {
  token: string;
  observation_id: string;
  designer_note: string | null;
  next_visit_on: string | null;
  created_at: string;
  open_count: number;
};

/** S1 손님 화면: 손님 + 그 손님 완료 기록(오래된 순) + 보낸 링크(최근 순) */
export type SalonClientDetail = { client: SalonClient; observations: Observation[]; shares: ReportShare[] };

export type SalonSendInput = {
  observationId: string;
  phone: string; // 숫자만
  name: string | null;
  note: string | null;
  nextVisitOn: string | null; // YYYY-MM-DD
};

export type NewObservation = {
  imageUri: string;
  washedHoursAgo: number;
  tags: string[];
  /** 넣지 않으면 오늘이 기간 안에 드는 진행 중 해보기에 자동으로 들어간다. null이면 어디에도 안 넣는다 */
  experimentId?: string | null;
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
  retryAnalysis(id: string): Promise<void>;
  getObservation(id: string): Promise<Observation | null>;
  listObservations(limit?: number): Promise<Observation[]>;
  subscribeObservation(id: string, cb: (o: Observation) => void): () => void;
  /** 화면에 띄울 수 있는 이미지 주소 (비공개 버킷은 서명된 URL) */
  imageUrl(path: string): Promise<string | null>;

  /** 기록 하나와 그 사진·히트맵 삭제 */
  deleteObservation(id: string): Promise<void>;
  /** 내 기록·사진·실험 전부 삭제 (계정은 남는다) */
  deleteAllMyData(): Promise<void>;

  listExperiments(): Promise<Experiment[]>;
  createExperiment(input: NewExperiment): Promise<Experiment>;
  setExperimentStatus(id: string, status: ExperimentState): Promise<void>;
  getExperimentDetail(id: string): Promise<ExperimentDetail | null>;

  /** 성분·제품·유형별 추천 (Supabase 카탈로그 표, 로그인 없이도 읽힌다) */
  getCatalog(): Promise<CatalogRows>;

  /** 미용실 모드: 내 손님 전체 (방문 수·마지막 방문 포함, 최근 방문 순) */
  listSalonClients(): Promise<SalonClientRow[]>;
  getSalonClient(id: string): Promise<SalonClientDetail | null>;
  /** 손님 저장(전화번호 기준, 동의 시각) → 기록 묶기 → 리포트 링크. 링크 토큰을 돌려준다.
   *  실패 메시지: login_required · phone_invalid · note_too_long · observation_not_found · salon_name_required */
  sendSalonReport(input: SalonSendInput): Promise<string>;

  /** 사용성 테스트용 행동 기록. 실패해도 앱 흐름은 막지 않는다 */
  track(name: string, props?: Record<string, string | number | boolean | null>): void;
}
