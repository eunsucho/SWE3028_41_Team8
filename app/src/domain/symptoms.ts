// 화면에 보이는 증상 5가지 (Figma v3: 기름기·붉은기·각질·비듬·뾰루지).
// 계산은 그대로 두피 타입별 정도(0~3, scalpDegree.ts)를 쓰고, 이름·색·말투만 쉬운 말로 바꾼다.
import { palette } from '@/theme/tokens';
import type { AnalysisResult } from './items';
import { judgeChange } from './judge';
import { BASE_SCORE, healthScore, MAX_SCORE, SCORE_PER_DEGREE } from './score';
import { degreeLevel, RECORD_THRESHOLD, typeDegrees } from './scalpDegree';
import type { ScalpType } from './scalpType';

export type SymptomKey = 'oil' | 'redness' | 'flake' | 'dandruff' | 'bump';

export type Symptom = {
  key: SymptomKey;
  label: string;
  /** 정도를 가져오는 두피 타입 */
  type: Exclude<ScalpType, 'normal' | 'seborrheic' | 'hair_loss'>;
  color: string;
  /** 흰 바탕 위 글자로 쓸 때 (노랑은 너무 옅어서 따로) */
  text: string;
};

export const SYMPTOMS: Symptom[] = [
  { key: 'oil', label: '기름기', type: 'oily', color: palette.yellow, text: palette.yellowText },
  { key: 'redness', label: '붉은기', type: 'sensitive', color: palette.pink, text: palette.rose },
  { key: 'flake', label: '각질', type: 'dry', color: palette.ink, text: palette.ink },
  { key: 'dandruff', label: '비듬', type: 'dandruff', color: palette.violetSoft, text: palette.violet },
  { key: 'bump', label: '뾰루지', type: 'inflammatory', color: palette.violetPale, text: palette.violet },
];

export const SYMPTOM: Record<SymptomKey, Symptom> = Object.fromEntries(SYMPTOMS.map((s) => [s.key, s])) as Record<SymptomKey, Symptom>;

/** 정도 0~3 → 화면 판정 (11/29~ 양호·주의·관리 필요·집중 관리). 리포트 8줄의 단계(degreeLevel)와 같은 경계 0.5 / 1.5 / 2.5 */
export const VERDICT = ['양호', '주의', '관리 필요', '집중 관리'] as const;
export function verdictOf(degree: number): string {
  return VERDICT[degreeLevel(degree)];
}

/** 가장 나쁜 단계 '집중 관리' */
export function isSevere(degree: number | null | undefined): boolean {
  return degree != null && degreeLevel(degree) >= 3;
}

/** '양호'가 아닌 것 = 정도 ≥ 0.5. 대표 두피 타입의 '있음'(PRESENT_MIN)과 같은 경계 */
export function isNoticeable(degree: number | null | undefined): boolean {
  return degree != null && degreeLevel(degree) >= 1;
}

/**
 * 화면 점수 40~100 (높을수록 좋음). 정도 0 → 100점, 1 → 80점, 2 → 60점, 3 → 40점 (= 100 − 20×정도).
 * 판정 말·좋아짐/나빠짐은 정도(0~3)로 하고, 이 점수는 그래프와 점수 차이에만 쓴다. 눈금은 domain/score.ts
 */
export function symptomScore(degree: number): number {
  return healthScore(degree);
}

/** 정도 차이 → 점수 차이의 크기 (예: 흔들림 기준 0.3 → 6점) */
export function scoreGap(degreeGap: number): number {
  return Math.round(degreeGap * SCORE_PER_DEGREE);
}

/** 그래프 세로 눈금의 아래·위 끝 */
export const SCORE_MIN = BASE_SCORE;
export const SCORE_MAX = MAX_SCORE;

/** 판정 구간 경계를 점수로 (그래프 배경 띠). 점수가 높을수록 좋아서 양호가 위쪽이다 */
export const VERDICT_BANDS = [
  { from: symptomScore(0.5), to: SCORE_MAX, label: '양호' },
  { from: symptomScore(1.5), to: symptomScore(0.5), label: '주의' },
  { from: SCORE_MIN, to: symptomScore(1.5), label: '관리 필요' },
] as const;

export type SymptomScores = Partial<Record<SymptomKey, number>>;

// ───────────── 화면에 그리는 6가지 (증상 5가지 + 탈모) ─────────────
// 탈모는 참고 지표라서 오늘 한 줄·가장 눈에 띄는 증상·성분 고르기·비교 문장 계산에는 넣지 않는다 (SYMPTOMS는 5가지 그대로).
// 홈 막대·상세 육각형·상세 줄처럼 "보여 주는" 곳만 이 목록(DISPLAY_SYMPTOMS)을 쓴다.
export type DisplayKey = SymptomKey | 'hair';
export type DisplaySymptom = Omit<Symptom, 'key' | 'type'> & { key: DisplayKey; type: Symptom['type'] | 'hair_loss' };
export const HAIR_SYMPTOM: DisplaySymptom = { key: 'hair', label: '탈모', type: 'hair_loss', color: palette.sky, text: palette.skyText };
export const DISPLAY_SYMPTOMS: DisplaySymptom[] = [...SYMPTOMS, HAIR_SYMPTOM];
export const DISPLAY_SYMPTOM: Record<DisplayKey, DisplaySymptom> = Object.fromEntries(DISPLAY_SYMPTOMS.map((s) => [s.key, s])) as Record<DisplayKey, DisplaySymptom>;
export type DisplayScores = Partial<Record<DisplayKey, number>>;

/** 헷갈리기 쉬운 각질·비듬 구분 한 줄 (사용성 테스트에서 둘을 헷갈려서 12/19 추가) */
export const FLAKE_VS_DANDRUFF = '각질은 잘고 하얀 가루, 비듬은 더 크고 누렇게 뭉친 조각이에요.';

/** 각질이나 비듬이 '양호'가 아니면 구분 한 줄을 보여 준다. 둘 다 양호하거나 없으면 null */
export function lookAlikeNote(deg: DisplayScores): string | null {
  return isNoticeable(deg.flake) || isNoticeable(deg.dandruff) ? FLAKE_VS_DANDRUFF : null;
}

/** 분석 결과 → 화면 6가지 정도(0~3): 증상 5가지 + 탈모 */
export function displayDegrees(result: AnalysisResult | null | undefined): DisplayScores {
  const out: DisplayScores = { ...symptomDegrees(result) };
  const hair = typeDegrees(result?.items).hair_loss;
  if (hair != null) out.hair = hair;
  return out;
}

/** 분석 결과 → 증상 5가지 정도(0~3) */
export function symptomDegrees(result: AnalysisResult | null | undefined): SymptomScores {
  const d = typeDegrees(result?.items);
  const out: SymptomScores = {};
  for (const s of SYMPTOMS) if (d[s.type] != null) out[s.key] = d[s.type];
  return out;
}

/** 두피 타입별로 먼저 볼 두 가지 (Figma 부록 A 프리셋) */
export const FOCUS_PRESET: Record<ScalpType, [SymptomKey, SymptomKey]> = {
  oily: ['oil', 'bump'],
  dry: ['flake', 'redness'],
  sensitive: ['redness', 'flake'],
  dandruff: ['dandruff', 'redness'],
  seborrheic: ['redness', 'oil'],
  inflammatory: ['bump', 'redness'],
  hair_loss: ['oil', 'redness'],
  normal: ['oil', 'redness'],
};

export function focusOf(scalpType: ScalpType | null | undefined): [SymptomKey, SymptomKey] {
  return FOCUS_PRESET[scalpType ?? 'normal'];
}

/** 두 정도의 변화 → 화면 말. 좋아짐·나빠짐은 judgeChange와 같은 판정(기준과 같으면 그대로). 1 넘게 바뀌면 '조금'을 뺀다 */
export function changeWord(before: number, after: number, threshold = RECORD_THRESHOLD): { word: string; tone: 'better' | 'worse' | 'same' } {
  const diff = after - before;
  const ch = judgeChange(before, after, threshold);
  if (ch === 'improved') return { word: diff < -1 ? '줄었어요' : '조금 줄었어요', tone: 'better' };
  if (ch === 'worsened') return { word: diff > 1 ? '늘었어요' : '조금 늘었어요', tone: 'worse' };
  return { word: '그대로', tone: 'same' };
}

/** "+6" 같은 점수 차이 (40~100 기준, 높을수록 좋아서 좋아지면 +). 그대로(judgeChange가 same)면 null */
export function deltaLabel(before: number, after: number, threshold = RECORD_THRESHOLD): string | null {
  if (judgeChange(before, after, threshold) === 'same') return null;
  const d = symptomScore(after) - symptomScore(before);
  return d > 0 ? `+${d}` : `−${Math.abs(d)}`;
}

/** 캐릭터 이미지 이름 (assets/char). 타입에 맞는 머리색 */
export const CHARACTER_OF: Record<ScalpType, string> = {
  oily: 'oily',
  dry: 'dry',
  sensitive: 'sensitive',
  dandruff: 'dandruff',
  seborrheic: 'seborrheic',
  inflammatory: 'dandruff_sensitive',
  hair_loss: 'normal',
  normal: 'normal',
};

/** 해보기 결과 한 줄: 시작 기준과 지금(두피 타입별 정도)을 증상 5가지 말로 */
export function symptomHeadline(baseline: Partial<Record<ScalpType, number>>, current: Partial<Record<ScalpType, number>>, threshold = RECORD_THRESHOLD, since = '시작할 때'): string {
  const better: string[] = [];
  const worse: string[] = [];
  for (const sy of SYMPTOMS) {
    const b = baseline[sy.type];
    const c = current[sy.type];
    if (b == null || c == null) continue;
    const ch = judgeChange(b, c, threshold);
    if (ch === 'improved') better.push(sy.label);
    if (ch === 'worsened') worse.push(sy.label);
  }
  const join = (l: string[]) => l.join('·');
  const subj = (l: string[]) => `${join(l)}${hasBatchim(l[l.length - 1]) ? '이' : '가'}`;
  if (!better.length && !worse.length) return `${since}${hasBatchim(since) ? '과' : '와'} 비교해 큰 변화가 없어요`;
  if (better.length && !worse.length) return `${since}보다 ${subj(better)} 줄었어요`;
  if (!better.length) return `${since}보다 ${subj(worse)} 늘었어요`;
  return `${subj(better)} 줄고, ${subj(worse)} 늘었어요`;
}

function hasBatchim(word: string): boolean {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0;
}

/** 홈 '오늘 두피' 카드의 변화 글자. 점수는 홈에 직접 쓰지 않고 이 말만 쓴다 */
export const CHANGE_BADGE = { improved: '개선', worsened: '악화' } as const;

/**
 * 지난번 대비 증상별 변화 (홈 '오늘 두피' 카드의 개선·악화).
 * 정도 차이가 흔들림 기준(RECORD_THRESHOLD = 0.3 ≈ 6점)보다 클 때만 넣는다. 기준 안쪽이면 아무것도 쓰지 않는다.
 * 상세 화면의 '지난번보다 줄었어요/늘었어요'와 같은 기준(judgeChange)이다.
 */
export function symptomChanges(prev: DisplayScores, cur: DisplayScores, threshold = RECORD_THRESHOLD): Partial<Record<DisplayKey, 'improved' | 'worsened'>> {
  const out: Partial<Record<DisplayKey, 'improved' | 'worsened'>> = {};
  for (const sy of DISPLAY_SYMPTOMS) {
    const a = prev[sy.key];
    const b = cur[sy.key];
    if (a == null || b == null) continue;
    const ch = judgeChange(a, b, threshold);
    if (ch !== 'same') out[sy.key] = ch;
  }
  return out;
}

/** 가장 눈에 띄는 증상 (없으면 null) */
export function topSymptom(deg: SymptomScores): Symptom | null {
  return SYMPTOMS.filter((sy) => isNoticeable(deg[sy.key])).sort((a, b) => (deg[b.key] ?? 0) - (deg[a.key] ?? 0))[0] ?? null;
}

/** 오늘 상태 한 줄 (비교할 기록이 없을 때): 가장 눈에 띄는 증상 */
export function todayHeadline(deg: SymptomScores): { title: string; rest: string } {
  const notOk = SYMPTOMS.filter((sy) => isNoticeable(deg[sy.key])).sort((a, b) => (deg[b.key] ?? 0) - (deg[a.key] ?? 0));
  if (!notOk.length) return { title: '다섯 가지 모두\n양호해요', rest: '기름기·붉은기·각질·비듬·뾰루지를 살펴봤어요.' };
  const top = notOk[0];
  const rest = notOk.length === 1 ? '나머지 네 가지는 양호해요.' : `${notOk.slice(1).map((sy) => sy.label).join('·')}도 주의가 필요해요.`;
  // 판정 말이 명사(주의·관리 필요…)라 '기름기 관리 필요'처럼 붙인다
  return { title: `${top.label}\n${verdictOf(deg[top.key] ?? 0)}`, rest };
}
