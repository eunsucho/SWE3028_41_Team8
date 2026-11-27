// 두피 고민 (첫 체험 고민 휠, 고민 기준 샴푸 궁합). 원본은 Supabase concerns·concern_ingredients 표(0007·0008), 이 파일은 예비본.
// 근거·결정: docs/research/ingredients-1125/README.md 4장.
//  - judge 'help'  : 도움 성분이 들었는지로 판정 (+avoid가 있으면 강한 주의 성분도 본다)
//  - judge 'avoid' : 강한 주의 성분이 없는지만 본다
//  - judge 'none'  : 성분으로 판정하지 않는다 → fallback(습관·약국·피부과·기록)으로 안내
import type { ScalpType } from '@/domain/scalpType';

export type ConcernJudge = 'help' | 'avoid' | 'none';
export type ConcernFallback = 'habit' | 'pharmacy' | 'clinic' | 'record';
export type ConcernRole = 'help' | 'avoid' | 'info';

export type Concern = {
  key: string;
  label: string;
  scalpTypes: ScalpType[];
  judge: ConcernJudge;
  /** judge 'none'일 때 보낼 곳 */
  fallback?: ConcernFallback;
  /** 비듬이 보일 때만 도움 성분으로 판정 (비듬 없는 가려움에는 항진균 성분을 연결하지 않음) */
  needsDandruff?: boolean;
  /** 성분 키 → 역할 */
  ingredients: { key: string; role: ConcernRole }[];
};

const ALL: ScalpType[] = ['normal', 'oily', 'dry', 'sensitive', 'dandruff', 'seborrheic', 'inflammatory', 'hair_loss'];
const IRRITANTS = ['sls', 'mit'];
const ANTIFUNGAL = ['piroctone', 'climbazole', 'zpt', 'teatree'];
const r = (role: ConcernRole, keys: string[]) => keys.map((key) => ({ key, role }));

export const CONCERNS: Concern[] = [
  { key: 'greasy', label: '오후면 머리가 떡져요', scalpTypes: ['oily', 'normal'], judge: 'help', ingredients: r('help', ['salicylic', 'niacinamide']) },
  { key: 'oil_fast', label: '하루만 안 감아도 기름져요', scalpTypes: ['oily', 'seborrheic'], judge: 'help', ingredients: r('help', ['salicylic', 'niacinamide']) },
  { key: 'odor', label: '정수리에서 냄새가 나요', scalpTypes: ['oily', 'seborrheic', 'normal'], judge: 'none', fallback: 'habit', ingredients: [] },
  { key: 'bump', label: '뾰루지가 자주 나요', scalpTypes: ['oily', 'inflammatory'], judge: 'help', ingredients: r('help', ['teatree']) },
  { key: 'tight_dry', label: '두피가 당기고 건조해요', scalpTypes: ['dry', 'sensitive'], judge: 'help',
    ingredients: [...r('help', ['panthenol', 'urea']), ...r('avoid', ['sls']), ...r('info', ['ceramide', 'hyaluronic'])] },
  { key: 'white_flake', label: '하얀 각질이 떨어져요', scalpTypes: ['dry'], judge: 'help', ingredients: r('help', ['salicylic', 'panthenol', 'urea']) },
  { key: 'redness', label: '두피가 붉어져요', scalpTypes: ['sensitive', 'seborrheic'], judge: 'help',
    ingredients: [...r('help', ['panthenol']), ...r('avoid', IRRITANTS), ...r('info', ['centella', 'licorice'])] },
  { key: 'sting', label: '샴푸를 바꾸면 따가워요', scalpTypes: ['sensitive'], judge: 'avoid', ingredients: r('avoid', IRRITANTS) },
  { key: 'itch', label: '두피가 가려워요', scalpTypes: ['normal', 'oily', 'dry', 'sensitive'], judge: 'avoid', ingredients: r('avoid', IRRITANTS) },
  { key: 'dandruff_fall', label: '어깨에 비듬이 떨어져요', scalpTypes: ['dandruff'], judge: 'help', ingredients: r('help', [...ANTIFUNGAL, 'ketoconazole']) },
  { key: 'black_clothes', label: '검은 옷 입기가 신경 쓰여요', scalpTypes: ['dandruff'], judge: 'help', ingredients: r('help', [...ANTIFUNGAL, 'ketoconazole']) },
  { key: 'itch_dandruff', label: '비듬과 함께 가려워요', scalpTypes: ['dandruff', 'seborrheic'], judge: 'help', needsDandruff: true,
    ingredients: r('help', ['piroctone', 'climbazole', 'zpt', 'ketoconazole']) },
  { key: 'oil_flake', label: '기름기와 각질이 같이 보여요', scalpTypes: ['seborrheic'], judge: 'help', ingredients: r('help', ['salicylic', 'piroctone', 'climbazole', 'zpt']) },
  { key: 'itch_red', label: '가렵고 붉어요', scalpTypes: ['seborrheic'], judge: 'help',
    ingredients: [...r('help', ['piroctone', 'climbazole', 'zpt', 'panthenol']), ...r('avoid', IRRITANTS)] },
  { key: 'pain', label: '만지면 아파요', scalpTypes: ['inflammatory'], judge: 'none', fallback: 'clinic', ingredients: [] },
  { key: 'thinning', label: '머리카락이 가늘어진 것 같아요', scalpTypes: ['normal', 'hair_loss'], judge: 'none', fallback: 'pharmacy',
    ingredients: r('info', ['caffeine', 'biotin', 'rosemary_oil', 'black_bean', 'ginseng', 'minoxidil']) },
  { key: 'shedding', label: '머리카락이 많이 빠져요', scalpTypes: ['hair_loss'], judge: 'none', fallback: 'clinic', ingredients: [] },
  { key: 'keep', label: '지금 상태를 유지하고 싶어요', scalpTypes: ['normal'], judge: 'avoid', ingredients: r('avoid', IRRITANTS) },
  { key: 'nothing', label: '딱히 없어요', scalpTypes: ALL, judge: 'none', fallback: 'record', ingredients: [] },
];

/** 이 유형의 고민 목록 (표 순서, '딱히 없어요'는 맨 끝) */
export function concernsForType(list: Concern[], type: ScalpType): Concern[] {
  const mine = list.filter((c) => c.scalpTypes.includes(type));
  return [...mine.filter((c) => c.key !== 'nothing'), ...mine.filter((c) => c.key === 'nothing')];
}
