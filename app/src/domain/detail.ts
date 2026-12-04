// 홈·상세 탭 개편 (Figma 19번, 11/29) 화면 계산. 화면과 무관한 규칙만 둔다 (테스트: __tests__/detail.test.ts).
// - 상세 탭: 측정 하나(같은 촬영에서 찍은 자리들)를 자리별로
// - 홈: 이번 달 달력 횟수, 월별 변화(한 달 평균)
import type { SpotKey } from '@/capture/spots';
import type { StepKey } from '@/data/catalog';
import type { ChangeType, Experiment, Observation } from '@/data/types';
import { judgeChange } from './judge';
import { degreeLevel, RECORD_THRESHOLD } from './scalpDegree';
import { focusOf, SYMPTOM, symptomDegrees, topSymptom, type SymptomKey, type SymptomScores } from './symptoms';
import type { ScalpType } from './scalpType';

export const SPOT_ORDER: SpotKey[] = ['crown', 'front', 'left', 'right', 'back'];

/** 같은 촬영으로 보는 시간 (첫 자리부터) */
export const MEASUREMENT_WINDOW_MIN = 30;

export type Measurement = {
  /** 대표 기록 id (정수리가 있으면 정수리, 없으면 처음 찍은 자리) */
  id: string;
  at: string;
  spots: Partial<Record<SpotKey, Observation>>;
  /** 같은 촬영에서 분석이 안 끝났거나 실패한 자리의 기록 id (지울 때 함께 지운다) */
  rest: string[];
};

export const siteOf = (o: Observation): SpotKey => (SPOT_ORDER.includes(o.site as SpotKey) ? (o.site as SpotKey) : 'crown');

const analyzed = (o: Observation) => o.status === 'done' && Boolean(o.result);

/**
 * 완료 기록 → 측정 (최근 순). 서로 다른 자리를 30분 안에 찍었으면 한 측정.
 * 같은 자리를 또 찍었거나 30분이 지나면 새 측정. 간편 촬영은 기록 하나 = 측정 하나.
 */
export function groupMeasurements(observations: Observation[], keep: (o: Observation) => boolean = analyzed): Measurement[] {
  const done = observations.filter(keep).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const out: { start: number; spots: Partial<Record<SpotKey, Observation>> }[] = [];
  for (const o of done) {
    const t = new Date(o.created_at).getTime();
    const cur = out[out.length - 1];
    const site = siteOf(o);
    if (cur && !cur.spots[site] && t - cur.start <= MEASUREMENT_WINDOW_MIN * 60_000) cur.spots[site] = o;
    else out.push({ start: t, spots: { [site]: o } });
  }
  const others = observations.filter((o) => !keep(o));
  return out.reverse().map(({ start, spots }) => {
    const main = spots.crown ?? SPOT_ORDER.map((k) => spots[k]).find(Boolean)!;
    const first = SPOT_ORDER.map((k) => spots[k]).filter((o): o is Observation => Boolean(o)).sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
    return { id: main.id, at: first.created_at, spots, rest: others.filter((o) => !spots[siteOf(o)] && Math.abs(new Date(o.created_at).getTime() - start) <= MEASUREMENT_WINDOW_MIN * 60_000).map((o) => o.id) };
  });
}

/** 증상 다섯 가지 중 가장 높은 단계 (0~3). 기록이 없으면 null */
export function worstLevel(deg: SymptomScores): number | null {
  const v = Object.values(deg).filter((d): d is number => d != null);
  return v.length ? Math.max(...v.map(degreeLevel)) : null;
}

export function spotLevel(o: Observation | undefined): number | null {
  return o ? worstLevel(symptomDegrees(o.result)) : null;
}

/** 측정 전체에서 가장 높은 단계. 병원을 권할지 정할 때는 종합이 아니라 가장 심한 한 곳을 본다 */
export function measurementLevel(m: Measurement): number | null {
  const lv = SPOT_ORDER.map((k) => spotLevel(m.spots[k])).filter((v): v is number => v != null);
  return lv.length ? Math.max(...lv) : null;
}

const STEPS: StepKey[] = ['habit', 'ingredient', 'pharmacy', 'clinic'];
const STEP_OF: Record<ChangeType, StepKey> = { habit: 'habit', shampoo: 'ingredient', add_product: 'ingredient', custom: 'ingredient' };

/** 상세 '지금 해볼 것' 하나: 집중 관리면 피부과, 쓰는 중인 게 있으면 그것, 아니면 시작 단계부터 아직 안 해본 것 */
export function nextStep(level: number | null, experiments: Pick<Experiment, 'status' | 'change_type'>[], start: StepKey): StepKey | 'running' {
  if ((level ?? 0) >= 3) return 'clinic';
  if (experiments.some((e) => e.status === 'running')) return 'running';
  const done = new Set(experiments.map((e) => STEP_OF[e.change_type]));
  return STEPS.slice(STEPS.indexOf(start)).find((k) => !done.has(k)) ?? 'clinic';
}

// ───────────── 홈: 이번 달 ─────────────

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** 이번 주(월~일)·이번 달에 찍은 횟수 (완료 기록, 폰 시간대) */
export function captureCounts(observations: Observation[], today: Date): { week: number; month: number } {
  const done = observations.filter((o) => o.status === 'done');
  const mon = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  const weekStart = ymd(mon);
  const monthKey = ymd(today).slice(0, 7);
  const days = done.map((o) => ymd(new Date(o.created_at)));
  return { week: days.filter((d) => d >= weekStart && d <= ymd(today)).length, month: days.filter((d) => d.startsWith(monthKey)).length };
}

// ───────────── 홈: 월별 변화 ─────────────

export type MonthPoint = { key: string; label: string; avg: number | null; count: number };

/** 이번 달까지 n달, 달마다 그 증상의 평균 정도 (그 달 찍은 기록의 평균) */
export function monthlyAverages(observations: Observation[], symptom: SymptomKey, today: Date, months = 4): MonthPoint[] {
  const out: MonthPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const key = ymd(d).slice(0, 7);
    const vals = observations
      .filter((o) => o.status === 'done' && o.result && ymd(new Date(o.created_at)).startsWith(key))
      .map((o) => symptomDegrees(o.result)[symptom])
      .filter((v): v is number => v != null);
    out.push({ key, label: `${d.getMonth() + 1}월`, avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null, count: vals.length });
  }
  return out;
}

/** 그래프로 볼 증상: 지금 가장 눈에 띄는 것, 없으면 유형의 첫 주목 증상 */
export function chartSymptom(deg: SymptomScores, type: ScalpType | null | undefined): SymptomKey {
  return topSymptom(deg)?.key ?? focusOf(type)[0];
}

function batchim(word: string): boolean {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0;
}

/** '8월보다 붉은기가 줄었어요' — 기록이 있는 가장 이른 달과 가장 최근 달을 흔들림 기준으로 비교 */
export function monthlyHeadline(points: MonthPoint[], symptom: SymptomKey): string {
  const has = points.filter((p) => p.avg != null);
  if (has.length < 2) return '한 달 기록이 더 쌓이면\n달마다 비교해 드려요';
  const a = has[0];
  const b = has[has.length - 1];
  const label = SYMPTOM[symptom].label;
  const subj = `${label}${batchim(label) ? '이' : '가'}`;
  const ch = judgeChange(a.avg!, b.avg!, RECORD_THRESHOLD);
  if (ch === 'improved') return `${a.label}보다\n${subj} 줄었어요`;
  if (ch === 'worsened') return `${a.label}보다\n${subj} 늘었어요`;
  // 'N월'은 받침이 ㄹ이라 늘 '과'
  return `${a.label}과 비교해\n${label}${batchim(label) ? '은' : '는'} 큰 변화가 없어요`;
}
