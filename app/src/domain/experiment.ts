// 실험 모드 규칙: "바꾼 뒤 4주, 시작할 때와 비교해 무엇이 달라졌나"
// 화면과 무관하게 테스트한다 (domain/__tests__/experiment.test.ts).
import type { Experiment, Observation } from '@/data/types';
import type { AnalysisResult, Change } from './items';
import { CHANGE_THRESHOLD, conditionMatch, judgeChange } from './judge';
import { buildHeadline } from './report';
import { COMPARE_TYPES, DEGREE_LABEL, degreeLevel, TYPE_NAME, typeDegrees, type TypeScores } from './scalpDegree';
import type { ScalpType } from './scalpType';

/** 기본 흔들림 기준. 기준 기록이 한 장이면 이 값 (비전팀 재현성 수치가 오면 바꾼다, ADR 0011) */
export const DEFAULT_THRESHOLD = CHANGE_THRESHOLD;
/** 같은 날 두 장의 차이가 이보다 크면 흔들림이 아니라 사진 문제로 본다 */
export const MAX_THRESHOLD = 1;
/** 결과를 "믿을 만하다"고 말하려면 필요한 같은 조건 기록 수 */
export const MIN_COMPARABLE = 3;
/** 현재 상태 = 최근 같은 조건 기록 몇 번의 평균인지 */
export const RECENT_WINDOW = 2;
/** 기준 기록을 찾는 범위: 시작일을 포함해 그 전 며칠 (ADR 0011) */
export const BASELINE_LOOKBACK_DAYS = 7;

const analyzed = (o: Observation) => o.status === 'done' && o.result != null;

/**
 * 해보기 기준 기록 (ADR 0011). 해보기를 위해 따로 찍는 기준 사진은 없다.
 * 1) 시작일 포함 이전 7일 안에서 분석이 끝난 가장 최근 기록
 * 2) 없으면 해보기 기간 안의 첫 기록
 * 3) 둘 다 없으면 null: 다음에 찍는 기록이 기준이 된다
 * 기준이 한 장이라 흔들림은 기본값(DEFAULT_THRESHOLD)을 쓴다.
 */
export function pickBaseline(startAt: string, before: Observation[], during: Observation[]): Observation | null {
  const start = parseLocalDate(startAt);
  const from = addDays(start, -BASELINE_LOOKBACK_DAYS).getTime();
  const to = addDays(start, 1).getTime();
  const pre = before
    .filter((o) => analyzed(o) && new Date(o.created_at).getTime() >= from && new Date(o.created_at).getTime() < to)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (pre[0]) return pre[0];
  return [...during].filter(analyzed).sort((a, b) => a.created_at.localeCompare(b.created_at))[0] ?? null;
}

/** 비교 점수: 두피 타입별 정도(0~3). 양호·탈모성(참고)은 비교하지 않는다 */
export type ItemScores = TypeScores;

/** 분석 결과에서 비교에 쓰는 타입별 정도만 */
export function scoresOf(result: AnalysisResult | null | undefined): ItemScores {
  const all = typeDegrees(result?.items);
  const out: ItemScores = {};
  for (const t of COMPARE_TYPES) if (all[t] != null) out[t] = all[t];
  return out;
}

export function averageScores(list: ItemScores[]): ItemScores {
  const out: ItemScores = {};
  for (const key of COMPARE_TYPES) {
    const vals = list.map((s) => s[key]).filter((v): v is number => v != null);
    if (vals.length) out[key] = round(vals.reduce((a, b) => a + b, 0) / vals.length);
  }
  return out;
}

/** 기준 사진끼리의 가장 큰 항목 차이를 흔들림으로 본다. 기본값보다 작으면 기본값. */
export function noiseThreshold(baselines: ItemScores[], base = DEFAULT_THRESHOLD): number {
  let spread = 0;
  for (const key of COMPARE_TYPES) {
    const vals = baselines.map((s) => s[key]).filter((v): v is number => v != null);
    if (vals.length >= 2) spread = Math.max(spread, Math.max(...vals) - Math.min(...vals));
  }
  return Math.min(MAX_THRESHOLD, Math.max(base, round(spread)));
}

/** 점수(0~3)를 가장 가까운 단계로 (리포트와 같은 degreeLevel) */
export const levelOf = degreeLevel;

export type ExperimentStatus = 'need_baseline' | 'no_records' | 'too_few' | 'ok';

export type ExperimentSummary = {
  status: ExperimentStatus;
  baselineDone: number;
  threshold: number;
  baselineWashed: number | null;
  baseline: ItemScores;
  current: ItemScores;
  changes: Partial<Record<ScalpType, Change>>;
  /** 기준과 감은 시간이 비슷해서 비교에 쓴 기록 (오래된 순) */
  comparable: Observation[];
  /** 분석은 됐지만 감은 시간이 달라 뺀 기록 */
  excluded: Observation[];
};

export function summarizeExperiment(observations: Observation[], baselineIds: string[]): ExperimentSummary {
  const sorted = [...observations].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const isBaseline = new Set(baselineIds);
  const baselines = sorted.filter((o) => isBaseline.has(o.id) && o.status === 'done' && o.result);
  const records = sorted.filter((o) => !isBaseline.has(o.id) && o.status === 'done' && o.result);

  const baselineScores = baselines.map((o) => scoresOf(o.result));
  const baseline = averageScores(baselineScores);
  const threshold = noiseThreshold(baselineScores);
  const baselineWashed = baselines[0]?.washed_hours_ago ?? null;

  const comparable = records.filter((o) => conditionMatch(baselineWashed, o.washed_hours_ago));
  const excluded = records.filter((o) => !conditionMatch(baselineWashed, o.washed_hours_ago));
  const current = averageScores(comparable.slice(-RECENT_WINDOW).map((o) => scoresOf(o.result)));

  const changes: Partial<Record<ScalpType, Change>> = {};
  for (const key of COMPARE_TYPES) {
    const b = baseline[key];
    const c = current[key];
    if (b != null && c != null) changes[key] = judgeChange(b, c, threshold);
  }

  const status: ExperimentStatus = !baselines.length
    ? 'need_baseline'
    : !comparable.length
      ? 'no_records'
      : comparable.length < MIN_COMPARABLE
        ? 'too_few'
        : 'ok';

  return { status, baselineDone: baselines.length, threshold, baselineWashed, baseline, current, changes, comparable, excluded };
}

/** 실험 결과 한 줄 */
export function experimentHeadline(changes: Partial<Record<string, Change>>): string {
  const anyChange = Object.values(changes).some((c) => c && c !== 'same');
  if (!anyChange) return '시작할 때와 비교해 큰 변화가 없어요';
  return `시작할 때보다 ${buildHeadline(changes, true)}`;
}

// ───────────── 날짜 (DB의 date 칸은 'YYYY-MM-DD', 사용자 기기 지역 날짜로 다룬다) ─────────────

export function parseLocalDate(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function toLocalDateString(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

function dayIndex(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86_400_000);
}

export type ExperimentProgress = {
  /** 1부터. 종료 뒤에는 마지막 날에 멈춘다 */
  day: number;
  totalDays: number;
  finished: boolean;
  isShootDay: boolean;
  /** 오늘까지(오늘 포함) 지나간 촬영 요일 수 */
  plannedSessions: number;
  nextShootDate: Date | null;
};

export function experimentProgress(
  exp: { start_at: string; end_at: string; schedule_days: number[] },
  now: Date = new Date(),
): ExperimentProgress {
  const start = parseLocalDate(exp.start_at);
  const end = parseLocalDate(exp.end_at);
  const totalDays = dayIndex(start, end) + 1;
  const today = dayIndex(start, now); // 0 = 시작일
  const finished = today > totalDays - 1;
  const lastCounted = Math.min(today, totalDays - 1);
  const days = new Set(exp.schedule_days);

  let planned = 0;
  for (let i = 0; i <= lastCounted; i++) if (days.has(addDays(start, i).getDay())) planned++;

  let next: Date | null = null;
  if (!finished) {
    for (let i = Math.max(today + 1, 0); i < totalDays; i++) {
      const d = addDays(start, i);
      if (days.has(d.getDay())) {
        next = d;
        break;
      }
    }
  }
  const inRange = today >= 0 && !finished;
  return {
    day: Math.max(1, lastCounted + 1),
    totalDays,
    finished,
    isShootDay: inRange && days.has(now.getDay()),
    plannedSessions: planned,
    nextShootDate: next,
  };
}

/** 같은 날 여러 번 찍어도 하루로 센다 */
export function countShootDays(observations: Observation[]): number {
  return new Set(observations.map((o) => toLocalDateString(new Date(o.created_at)))).size;
}

function round(v: number): number {
  return Math.round(v * 1e6) / 1e6;
}

// ───────────── 화면 문구 ─────────────

export const CHANGE_TYPE_LABEL = {
  shampoo: '샴푸를 바꿨어요',
  add_product: '제품을 추가했어요',
  habit: '생활 습관을 바꿨어요',
  custom: '기타',
} as const;

export const CHANGE_TYPE_PLACEHOLDER = {
  shampoo: '예: 닥터OO 약산성 샴푸',
  add_product: '예: 두피 토닉, 스케일러',
  habit: '예: 저녁에 감기, 미온수로 헹구기',
  custom: '무엇을 바꿨는지 적어 주세요',
} as const;

export const WEEKDAY_LABEL = ['일', '월', '화', '수', '목', '금', '토'] as const;

/** [1, 4] → "월·목". 월요일부터 순서대로 */
export function formatSchedule(days: number[]): string {
  const order = [1, 2, 3, 4, 5, 6, 0];
  return order.filter((d) => days.includes(d)).map((d) => WEEKDAY_LABEL[d]).join('·');
}

/** "11월 2일" */
export function formatShortDate(d: Date): string {
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

// ───────────── 촬영일 알림 ─────────────

export type ReminderPlan = { weekday: number; hour: number; minute: number; title: string; body: string };

/**
 * 진행 중 실험의 촬영 요일마다 매주 알림. weekday는 알림 라이브러리 규칙(1=일 … 7=토).
 * 시각은 'HH:MM' (기본 20:00).
 */
export function reminderPlan(exp: Pick<Experiment, 'title' | 'schedule_days' | 'status'>, time = '20:00'): ReminderPlan[] {
  if (exp.status !== 'running') return [];
  const [hour, minute] = time.split(':').map(Number);
  return [...exp.schedule_days].sort((a, b) => a - b).map((d) => ({
    weekday: d + 1,
    hour,
    minute,
    title: '오늘은 두피 기록하는 날이에요',
    body: `'${exp.title}' 해보기 · 머리 감은 지 비슷한 시간에 찍어 주세요`,
  }));
}

/** 실험 결과를 메신저로 보낼 글 */
export function experimentShareText(title: string, totalDays: number, s: ExperimentSummary): string {
  const lines = [`두피로그 · '${title}' ${totalDays}일 해보기`, experimentHeadline(s.changes)];
  for (const key of COMPARE_TYPES) {
    const ch = s.changes[key];
    if (!ch || ch === 'same') continue;
    lines.push(`- ${TYPE_NAME[key]}: ${DEGREE_LABEL[levelOf(s.baseline[key]!)]} → ${DEGREE_LABEL[levelOf(s.current[key]!)]}`);
  }
  lines.push(`같은 조건 기록 ${s.comparable.length}번으로 비교 · 의료 진단이 아니에요`);
  return lines.join('\n');
}
