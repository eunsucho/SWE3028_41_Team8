// 쓰는 제품·습관 기간 규칙: "바꾼 뒤로 시작할 때와 비교해 무엇이 달라졌나". 기간에 끝이 정해져 있지 않다 (11/29).
// 화면과 무관하게 테스트한다 (domain/__tests__/experiment.test.ts).
import type { Observation } from '@/data/types';
import type { AnalysisResult, Change } from './items';
import { CHANGE_THRESHOLD, judgeChange } from './judge';
import { buildHeadline } from './report';
import { COMPARE_TYPES, DEGREE_LABEL, degreeLevel, TYPE_NAME, typeDegrees, type TypeScores } from './scalpDegree';
import type { ScalpType } from './scalpType';
import { MEDICAL_NOTE } from './wording';

/** 기본 흔들림 기준. 기준 기록이 한 장이면 이 값 (비전팀 재현성 수치가 오면 바꾼다, ADR 0011) */
export const DEFAULT_THRESHOLD = CHANGE_THRESHOLD;
/** 같은 날 두 장의 차이가 이보다 크면 흔들림이 아니라 사진 문제로 본다 */
export const MAX_THRESHOLD = 1;
/** 결과를 "믿을 만하다"고 말하려면 필요한 같은 조건 기록 수 */
export const MIN_COMPARABLE = 3;
/** 현재 상태 = 최근 같은 조건 기록 몇 번의 평균인지 */
export const RECENT_WINDOW = 2;
/** 끝을 정하지 않은 기간의 end_at (DB 칸이 not null이라 먼 날짜로 둔다). 새 것을 알려주면 그날로 줄인다 */
export const OPEN_END = '2099-12-31';
export const isOpenEnded = (endAt: string) => endAt >= '2090-01-01';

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
  /** 비교에 쓴 기록 (오래된 순). 감은 시간이 달라도 빼지 않는다 (11/29) */
  comparable: Observation[];
  /** 예전에는 감은 시간이 다르면 뺐다. 지금은 늘 비어 있다 */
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

  const comparable = records;
  const excluded: Observation[] = [];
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

// ───────────── 촬영 알림 (11/29: 해보기와 상관없이, 사용자가 고른 주기·요일·시간) ─────────────

export type ReminderCadence = 'weekly' | 'biweekly' | 'monthly';
export type ReminderPrefs = { on: boolean; cadence: ReminderCadence; weekday: number; hour: number };
export const DEFAULT_REMINDER: ReminderPrefs = { on: false, cadence: 'biweekly', weekday: 0, hour: 21 };
export const CADENCE_LABEL: Record<ReminderCadence, string> = { weekly: '매주', biweekly: '2주마다', monthly: '한 달마다' };

/** profiles.notification_prefs(jsonb)에서 읽기. 모르는 값은 기본값으로 */
export function readReminderPrefs(raw: unknown): ReminderPrefs {
  const r = (raw ?? {}) as Partial<ReminderPrefs>;
  const cadence = r.cadence === 'weekly' || r.cadence === 'monthly' || r.cadence === 'biweekly' ? r.cadence : DEFAULT_REMINDER.cadence;
  const weekday = Number.isInteger(r.weekday) && r.weekday! >= 0 && r.weekday! <= 6 ? r.weekday! : DEFAULT_REMINDER.weekday;
  const hour = Number.isInteger(r.hour) && r.hour! >= 0 && r.hour! <= 23 ? r.hour! : DEFAULT_REMINDER.hour;
  return { on: r.on === true, cadence, weekday, hour };
}

// 2주마다는 고정된 기준 주(2026-01-04 일요일)부터 짝수 번째 주로 센다 → 앱을 다시 열어도 같은 날짜가 나온다

/** 다음 알림 날짜 count개 (now 이후). 한 달마다 = 매달 첫 번째 그 요일 */
export function nextReminderDates(p: ReminderPrefs, now: Date = new Date(), count = 6): Date[] {
  const out: Date[] = [];
  const at = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), p.hour, 0, 0, 0);
  if (p.cadence === 'monthly') {
    for (let m = 0; out.length < count && m < count + 2; m++) {
      const first = new Date(now.getFullYear(), now.getMonth() + m, 1);
      const d = addDays(first, (p.weekday - first.getDay() + 7) % 7);
      if (at(d) > now) out.push(at(d));
    }
    return out;
  }
  const step = p.cadence === 'weekly' ? 1 : 2;
  let d = addDays(now, (p.weekday - now.getDay() + 7) % 7);
  if (at(d) <= now) d = addDays(d, 7);
  while (out.length < count) {
    const weeks = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 4)) / (7 * 86_400_000));
    if (step === 1 || ((weeks % 2) + 2) % 2 === 0) out.push(at(d));
    d = addDays(d, 7);
  }
  return out;
}

/** "2주마다 일요일 밤 9시" */
export function reminderLabel(p: ReminderPrefs): string {
  const h = p.hour;
  const part = h < 12 ? `오전 ${h === 0 ? 12 : h}시` : h < 18 ? `오후 ${h === 12 ? 12 : h - 12}시` : `밤 ${h - 12}시`;
  return `${CADENCE_LABEL[p.cadence]} ${WEEKDAY_LABEL[p.weekday]}요일 ${part}`;
}

/** 쓰는 기간 결과를 메신저로 보낼 글 */
export function experimentShareText(title: string, days: number, s: ExperimentSummary): string {
  const lines = [`두피로그: '${title}' 쓴 지 ${days}일`, experimentHeadline(s.changes)];
  for (const key of COMPARE_TYPES) {
    const ch = s.changes[key];
    if (!ch || ch === 'same') continue;
    lines.push(`- ${TYPE_NAME[key]}: ${DEGREE_LABEL[levelOf(s.baseline[key]!)]} → ${DEGREE_LABEL[levelOf(s.current[key]!)]}`);
  }
  lines.push(`기록 ${s.comparable.length}번으로 비교했어요.`, MEDICAL_NOTE);
  return lines.join('\n');
}
