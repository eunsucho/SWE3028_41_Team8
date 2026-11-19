// 두피 타입 8종 판정 (AI Hub '한국인 두피 상태 이미지' 가이드라인 표).
// 서버 server/app/scalp_type.py와 같은 규칙. shared/test-cases/scalp_type.json으로 함께 검증한다.
// '있음' = 증상 기대값 ≥ 0.5 (화면의 '약간' 이상과 같은 기준). 자세한 식: docs/screen-metrics.md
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

/** 규칙 버전. 결과마다 기록된다. v2: '있음'을 단계(가장 높은 확률) 대신 기대값 ≥ 0.5로 */
export const SCALP_TYPE_RULE_VERSION = 'type-rules-v2-expected';
/** 기대값이 이 이상이면 '있음'. 반올림하면 1(약간) 이상인 값과 같다 (degreeLevel) */
export const PRESENT_MIN = 0.5;

export function isPresent(expected: number | null | undefined): boolean {
  return (expected ?? 0) >= PRESENT_MIN;
}

/** expected: 항목별 기대값(0~3). 없는 항목은 0 */
export function classifyScalpType(expected: Partial<Record<ItemKey, number>>): ScalpType {
  const e = (k: ItemKey) => expected[k] ?? 0;
  const present = (k: ItemKey) => isPresent(e(k));

  const exact = TYPES.find((t) =>
    ITEMS.every((k) => {
      const sign = SCALP_TYPE_RULE[t][k];
      return sign === '+-' || (sign === '+' ? present(k) : !present(k));
    }),
  );
  if (exact) return exact;

  // 표와 딱 맞지 않으면 가장 가까운 타입: '+'는 있으면 기대값만큼 +, 없으면 -1 / '-'는 있으면 기대값만큼 -
  const score = (t: ScalpType) =>
    ITEMS.reduce((s, k) => {
      const sign = SCALP_TYPE_RULE[t][k];
      if (sign === '+') return s + (present(k) ? e(k) : -1);
      if (sign === '-' && present(k)) return s - e(k);
      return s;
    }, 0);
  // 동점이면 표의 앞 행
  return TYPES.reduce((best, t) => (score(t) > score(best) ? t : best), TYPES[0]);
}

function expectedOf(items: AnalysisResult['items']): Partial<Record<ItemKey, number>> {
  const out: Partial<Record<ItemKey, number>> = {};
  for (const k of ITEMS) {
    const it = items?.[k];
    if (it) out[k] = it.expected;
  }
  return out;
}

export function scalpTypeOf(items: AnalysisResult['items']): ScalpType {
  return classifyScalpType(expectedOf(items));
}

/** 이 타입으로 본 근거: 표에서 '+'인 항목 중 '있음'인 것 (항목 키) */
export function scalpTypeBasisKeys(type: ScalpType, items: AnalysisResult['items']): ItemKey[] {
  return ITEMS.filter((k) => SCALP_TYPE_RULE[type][k] === '+' && isPresent(items?.[k]?.expected));
}

/** 근거 항목의 한글 이름 */
export function scalpTypeBasis(type: ScalpType, items: AnalysisResult['items']): string[] {
  return scalpTypeBasisKeys(type, items).map((k) => ITEM_LABEL[k]);
}
