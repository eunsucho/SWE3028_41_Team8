// 항목 키는 모델 서버(app/schemas.py)가 정하고, 화면에 보이는 한글 이름은 앱이 관리한다 (T6).
import type { components } from '@/api/model-server.gen';

export type AnalysisResult = components['schemas']['AnalysisResult'];
export type ItemResult = components['schemas']['ItemResult'];
export type ItemKey = keyof NonNullable<AnalysisResult['items']> &
  (
    | 'micro_keratin'
    | 'excess_sebum'
    | 'inter_follicular_erythema'
    | 'follicular_pustule'
    | 'dandruff'
    | 'hair_loss'
  );
export type Change = 'improved' | 'worsened' | 'same';

/** 화면에 나오는 순서 */
export const ITEM_ORDER: ItemKey[] = [
  'excess_sebum',
  'micro_keratin',
  'inter_follicular_erythema',
  'dandruff',
  'follicular_pustule',
  'hair_loss',
];

export const ITEM_LABEL: Record<ItemKey, string> = {
  micro_keratin: '미세각질',
  excess_sebum: '피지과다',
  inter_follicular_erythema: '모낭사이홍반',
  follicular_pustule: '모낭홍반·농포',
  dandruff: '비듬',
  hair_loss: '탈모',
};

export const LEVEL_LABEL = ['정상', '경미', '중등도', '중증'] as const;
