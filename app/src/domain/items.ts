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

export const ITEM_DESCRIPTION: Record<ItemKey, string> = {
  micro_keratin: '두피 표면에 하얀 각질이 일어난 정도',
  excess_sebum: '두피를 덮은 피지가 빛을 반사하는 정도',
  inter_follicular_erythema: '모낭 사이 두피가 붉은 정도',
  follicular_pustule: '모낭 주변 붉은 기와 고름(농포)',
  dandruff: '두피에서 떨어지는 각질 조각',
  hair_loss: '참고 지표예요. 모발 수는 측정하지 않아요.',
};

export const LEVEL_LABEL = ['정상', '경미', '중등도', '중증'] as const;

export const SCALP_TYPE_LABEL: Record<NonNullable<AnalysisResult['scalp_type']>, string> = {
  // AI Hub 가이드라인 표의 8종 이름
  normal: '양호 (정상)',
  dry: '건성',
  oily: '지성',
  sensitive: '민감성',
  seborrheic: '지루성',
  inflammatory: '염증성',
  dandruff: '비듬성',
  hair_loss: '탈모성',
};

export const CHANGE_LABEL: Record<Change, string> = { improved: '좋아짐', worsened: '나빠짐', same: '그대로' };
