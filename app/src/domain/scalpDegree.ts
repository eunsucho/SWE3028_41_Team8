// 두피 타입 8종별 "정도" (0~3). 모델은 6개 증상 단계를 내고, 앱이 AI Hub 표의 '+' 항목으로 타입별 정도를 계산한다.
// 화면·비교·실험·인사이트는 모두 이 8줄 기준으로 본다. 서버·모델 출력은 그대로(6개 증상).
import type { AnalysisResult, Change, ItemKey } from './items';
import { CHANGE_THRESHOLD, judgeChange } from './judge';
import type { ScalpType } from './scalpType';

/** 기본 표시 순서 */
export const TYPE_ORDER: ScalpType[] = ['seborrheic', 'oily', 'sensitive', 'dandruff', 'dry', 'inflammatory', 'hair_loss', 'normal'];
/** 좋아짐·나빠짐을 판단하는 타입. 양호(다른 타입의 반대)와 탈모성(참고 지표)은 정도만 보여준다 */
export const COMPARE_TYPES: ScalpType[] = TYPE_ORDER.filter((t) => t !== 'hair_loss' && t !== 'normal');
/** 기록 대 기록 비교의 흔들림 기준 */
export const RECORD_THRESHOLD = CHANGE_THRESHOLD;

export const TYPE_NAME: Record<ScalpType, string> = {
  normal: '양호',
  dry: '건성',
  oily: '지성',
  sensitive: '민감성',
  seborrheic: '지루성',
  inflammatory: '염증성',
  dandruff: '비듬성',
  hair_loss: '탈모성',
};

export const TYPE_DESCRIPTION: Record<ScalpType, string> = {
  normal: '눈에 띄는 증상이 적을수록 높아요',
  dry: '미세각질이 일어난 정도',
  oily: '피지가 많은 정도',
  sensitive: '모낭 사이 두피가 붉은 정도',
  seborrheic: '피지와 붉은 기가 함께 보이는 정도',
  inflammatory: '모낭 주변 붉은 기와 고름(농포) 정도',
  dandruff: '떨어지는 각질 조각(비듬) 정도',
  hair_loss: '참고 지표예요. 모발 수는 측정하지 않아요.',
};

export const DEGREE_LABEL = ['없음', '약간', '보통', '뚜렷'] as const;

/** 타입별 정도를 만드는 증상 (AI Hub 표에서 그 타입만 '+'인 항목) */
const SOURCE: Record<Exclude<ScalpType, 'normal' | 'seborrheic'>, ItemKey> = {
  dry: 'micro_keratin',
  oily: 'excess_sebum',
  sensitive: 'inter_follicular_erythema',
  inflammatory: 'follicular_pustule',
  dandruff: 'dandruff',
  hair_loss: 'hair_loss',
};

export type TypeScores = Partial<Record<ScalpType, number>>;

/** 증상 기대값(0~3) → 타입별 정도(0~3) */
export function typeDegrees(items: AnalysisResult['items']): TypeScores {
  if (!items) return {};
  const e = (k: ItemKey) => items[k]?.expected;
  const out: TypeScores = {};
  for (const [t, k] of Object.entries(SOURCE) as [ScalpType, ItemKey][]) {
    const v = e(k);
    if (v != null) out[t] = round(v);
  }
  // 지루성 = 피지와 홍반이 "함께" 있어야 하므로 둘 중 낮은 쪽
  const sebum = e('excess_sebum');
  const redness = e('inter_follicular_erythema');
  if (sebum != null && redness != null) out.seborrheic = round(Math.min(sebum, redness));
  // 양호 = 가장 심한 증상의 반대. 탈모도 포함한다 (AI Hub 표에서 양호는 탈모도 '-'). 탈모가 뚜렷한데 양호가 높게 나오면 모순이라서
  const symptoms = (['micro_keratin', 'excess_sebum', 'inter_follicular_erythema', 'follicular_pustule', 'dandruff', 'hair_loss'] as ItemKey[])
    .map(e)
    .filter((v): v is number => v != null);
  if (symptoms.length) out.normal = round(3 - Math.max(...symptoms));
  return out;
}

/** 정도(0~3) → 없음·약간·보통·뚜렷. 반올림이고 .5는 올린다 (0.5→약간, 1.5→보통, 2.5→뚜렷) */
export function degreeLevel(score: number): number {
  return Math.max(0, Math.min(3, Math.floor(score + 0.5)));
}

export type TypeRow = { type: ScalpType; degree: number; level: number; main: boolean; reference: boolean };

/** 리포트 8줄: 대표 타입 → 나머지는 정도 높은 순 → 탈모성(참고) → 양호 */
export function typeRows(result: AnalysisResult | null | undefined): TypeRow[] {
  const d = typeDegrees(result?.items);
  const main = result?.scalp_type ?? null;
  const rank = (t: ScalpType) => (t === main ? 0 : t === 'hair_loss' ? 2 : t === 'normal' ? 3 : 1);
  return TYPE_ORDER.filter((t) => d[t] != null)
    .map((t) => ({ type: t, degree: d[t]!, level: degreeLevel(d[t]!), main: t === main, reference: t === 'hair_loss' }))
    .sort((a, b) => rank(a.type) - rank(b.type) || b.degree - a.degree || TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type));
}

/** 직전 기록과 타입별 비교. 정도가 기준보다 많이 내려가면 좋아짐 */
export function typeChanges(
  current: AnalysisResult | null | undefined,
  previous: AnalysisResult | null | undefined,
  threshold = RECORD_THRESHOLD,
): Partial<Record<ScalpType, Change>> {
  const a = typeDegrees(previous?.items);
  const b = typeDegrees(current?.items);
  const out: Partial<Record<ScalpType, Change>> = {};
  for (const t of COMPARE_TYPES) {
    if (a[t] != null && b[t] != null) out[t] = judgeChange(a[t]!, b[t]!, threshold);
  }
  return out;
}

function round(v: number): number {
  return Math.round(v * 1e6) / 1e6;
}
