// 두피 타입 8종 판정 (AI Hub '한국인 두피 상태 이미지' 가이드라인 표).
// 서버 server/app/scalp_type.py와 같은 규칙. shared/test-cases/scalp_type.json으로 함께 검증한다.
import { ITEM_LABEL, type AnalysisResult, type ItemKey } from './items';

export type ScalpType = NonNullable<AnalysisResult['scalp_type']>;
type Sign = '+' | '-' | '+-';

const ITEMS: ItemKey[] = ['micro_keratin', 'excess_sebum', 'inter_follicular_erythema', 'follicular_pustule', 'dandruff', 'hair_loss'];

/** 표의 행 순서 그대로 (동점이면 앞이 우선). '+' 있음, '-' 없음, '+-' 상관없음 */
export const SCALP_TYPE_RULE: Record<ScalpType, Record<ItemKey, Sign>> = {
  normal: { micro_keratin: '-', excess_sebum: '-', inter_follicular_erythema: '-', follicular_pustule: '-', dandruff: '-', hair_loss: '-' },
  dry: { micro_keratin: '+', excess_sebum: '-', inter_follicular_erythema: '-', follicular_pustule: '-', dandruff: '-', hair_loss: '-' },
  oily: { micro_keratin: '-', excess_sebum: '+', inter_follicular_erythema: '-', follicular_pustule: '-', dandruff: '-', hair_loss: '-' },
  sensitive: { micro_keratin: '+-', excess_sebum: '-', inter_follicular_erythema: '+', follicular_pustule: '-', dandruff: '-', hair_loss: '-' },
  seborrheic: { micro_keratin: '+-', excess_sebum: '+', inter_follicular_erythema: '+', follicular_pustule: '-', dandruff: '+-', hair_loss: '-' },
  inflammatory: { micro_keratin: '+-', excess_sebum: '+-', inter_follicular_erythema: '-', follicular_pustule: '+', dandruff: '+-', hair_loss: '-' },
  dandruff: { micro_keratin: '+-', excess_sebum: '+-', inter_follicular_erythema: '-', follicular_pustule: '-', dandruff: '+', hair_loss: '-' },
  hair_loss: { micro_keratin: '-', excess_sebum: '-', inter_follicular_erythema: '-', follicular_pustule: '-', dandruff: '-', hair_loss: '+' },
};

const TYPES = Object.keys(SCALP_TYPE_RULE) as ScalpType[];

/** levels: 항목별 [단계 0~3, 점수]. 없는 항목은 [0, 0]. 단계 1(경미) 이상이면 '있음' */
export function classifyScalpType(levels: Partial<Record<ItemKey, [number, number]>>): ScalpType {
  const get = (k: ItemKey) => levels[k] ?? [0, 0];
  const present = (k: ItemKey) => get(k)[0] >= 1;

  const exact = TYPES.find((t) =>
    ITEMS.every((k) => {
      const sign = SCALP_TYPE_RULE[t][k];
      return sign === '+-' || (sign === '+' ? present(k) : !present(k));
    }),
  );
  if (exact) return exact;

  // 표와 딱 맞지 않으면 가장 가까운 타입: '+'는 있으면 점수만큼 +, 없으면 -1 / '-'는 있으면 점수만큼 -
  const score = (t: ScalpType) =>
    ITEMS.reduce((s, k) => {
      const sign = SCALP_TYPE_RULE[t][k];
      const e = get(k)[1];
      if (sign === '+') return s + (present(k) ? e : -1);
      if (sign === '-' && present(k)) return s - e;
      return s;
    }, 0);
  return TYPES.reduce((best, t) => (score(t) > score(best) ? t : best), TYPES[0]);
}

export function scalpTypeOf(items: AnalysisResult['items']): ScalpType {
  const levels: Partial<Record<ItemKey, [number, number]>> = {};
  for (const k of ITEMS) {
    const it = items?.[k];
    if (it) levels[k] = [it.grade, it.expected];
  }
  return classifyScalpType(levels);
}

/** 이 타입으로 본 근거: 표에서 '+'인 항목 중 실제로 보인 것 */
export function scalpTypeBasis(type: ScalpType, items: AnalysisResult['items']): string[] {
  return ITEMS.filter((k) => SCALP_TYPE_RULE[type][k] === '+' && (items?.[k]?.grade ?? 0) >= 1).map((k) => ITEM_LABEL[k]);
}
