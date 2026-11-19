// 성분 사전 v0.2 (2026-11-17, 전문가 검토 전 초안). 근거는 PubMed에서 확인한 논문만 쓴다.
// 화면 문구 원칙: "~해요"로 짧게, "치료·개선·예방"은 쓰지 않는다. 의약품에는 늘 "약사에게 물어보세요".
import type { ImageSourcePropType } from 'react-native';

import type { SymptomKey } from '@/domain/symptoms';

export type IngredientKey =
  | 'piroctone' | 'climbazole' | 'zpt' | 'salicylic' | 'panthenol' | 'niacinamide' | 'teatree' | 'caffeine' | 'biotin' | 'menthol'
  | 'ketoconazole' | 'minoxidil'
  | 'sls' | 'mit' | 'fragrance' | 'allergen_fragrance';

export type IngredientKind = 'look' | 'pharmacy' | 'caution';
export type Grade = 'A' | 'B' | 'C' | '—';

export type Ingredient = {
  key: IngredientKey;
  name: string;
  en: string;
  kind: IngredientKind;
  symptoms: SymptomKey[];
  /** 한 줄 (칩·목록) */
  short: string;
  /** 하는 일 */
  what: string;
  grade: Grade;
  evidence: string;
  caution?: string;
  /** 약국 성분만: 약사 안내 */
  pharmacy?: string;
  doi?: string;
  icon?: ImageSourcePropType;
};

const ic = {
  piroctone: require('../../assets/ing/piroctone.png'),
  climbazole: require('../../assets/ing/climbazole.png'),
  zpt: require('../../assets/ing/zpt.png'),
  salicylic: require('../../assets/ing/salicylic.png'),
  panthenol: require('../../assets/ing/panthenol.png'),
  niacinamide: require('../../assets/ing/niacinamide.png'),
  teatree: require('../../assets/ing/teatree.png'),
  caffeine: require('../../assets/ing/caffeine.png'),
  biotin: require('../../assets/ing/biotin.png'),
  menthol: require('../../assets/ing/menthol.png'),
  ketoconazole: require('../../assets/ing/ketoconazole.png'),
  minoxidil: require('../../assets/ing/minoxidil.png'),
};

export const INGREDIENTS: Ingredient[] = [
  {
    key: 'piroctone', name: '피록톤올아민', en: 'Piroctone Olamine', kind: 'look', symptoms: ['dandruff'], grade: 'B', icon: ic.piroctone,
    short: '비듬균을 줄여요',
    what: '비듬을 만드는 곰팡이(말라세지아)가 덜 자라게 해요. 샴푸에 넣어 쓰는 비듬 방지 성분이에요.',
    evidence: '징크피리치온 샴푸와 비교한 시험에서 비슷하게 비듬이 줄었어요. 살리실산과 함께 쓴 시험도 있어요.',
    caution: '드물게 따갑거나 붉어질 수 있어요.', doi: '10.1111/j.1468-2494.2010.00623.x',
  },
  {
    key: 'climbazole', name: '클림바졸', en: 'Climbazole', kind: 'look', symptoms: ['dandruff'], grade: 'B', icon: ic.climbazole,
    short: '비듬균을 줄여요',
    what: '비듬균이 덜 자라게 해요.',
    evidence: '징크피리치온 샴푸와 비교한 시험이 있어요. 실험실에서는 0.5% 농도가 케토코나졸 2% 샴푸와 비슷하게 균을 막았어요.',
    caution: '드물게 자극이 있을 수 있어요.', doi: '10.1111/jocd.16219',
  },
  {
    key: 'zpt', name: '징크피리치온', en: 'Zinc Pyrithione', kind: 'look', symptoms: ['dandruff'], grade: 'B', icon: ic.zpt,
    short: '비듬균을 줄여요',
    what: '비듬균이 덜 자라게 해요. 두피 표면에 얇게 남아서 작용해요.',
    evidence: '비듬 샴푸 비교 시험의 기준 성분으로 자주 쓰여요. 국내 시판 제품에는 거의 없어요.',
    doi: '10.1111/j.1468-2494.2010.00623.x',
  },
  {
    key: 'salicylic', name: '살리실산', en: 'Salicylic Acid', kind: 'look', symptoms: ['flake', 'oil'], grade: 'B', icon: ic.salicylic,
    short: '각질을 떼어내요',
    what: '두피 각질을 부드럽게 떼어내요.',
    evidence: '살리실산이 든 샴푸로 4주 동안 두피 각질과 붉은기가 줄었다는 비교 시험이 있어요.',
    caution: '두피가 건조하거나 갈라졌으면 따가울 수 있어요.', doi: '10.1111/j.1473-2165.2009.00460.x',
  },
  {
    key: 'panthenol', name: '판테놀', en: 'Panthenol', kind: 'look', symptoms: ['redness'], grade: 'C', icon: ic.panthenol,
    short: '붉은 두피를 진정해요',
    what: '피부 보호막을 도와 붉고 예민한 피부를 진정해요. 덱스판테놀도 같은 성분이에요.',
    evidence: '피부 보습과 보호막 회복을 돕는다는 연구들을 모은 리뷰가 있어요. 두피만 따로 본 연구는 적어요.',
    doi: '10.1080/09546634.2017.1325310',
  },
  {
    key: 'niacinamide', name: '나이아신아마이드', en: 'Niacinamide', kind: 'look', symptoms: ['oil'], grade: 'C', icon: ic.niacinamide,
    short: '기름기를 잡아줘요',
    what: '피지를 줄이는 데 도움을 줘요.',
    evidence: '2% 나이아신아마이드를 얼굴에 4주 발랐더니 피지가 줄었어요. 두피는 아직 연구가 없어요.',
    doi: '10.1080/14764170600717704',
  },
  {
    key: 'teatree', name: '티트리', en: 'Tea Tree Leaf Oil', kind: 'look', symptoms: ['dandruff', 'bump'], grade: 'B', icon: ic.teatree,
    short: '비듬균을 줄이는 오일',
    what: '비듬균을 줄이는 천연 오일이에요.',
    evidence: '5% 티트리 샴푸를 4주 쓴 사람은 비듬 점수가 41% 줄었어요(가짜 샴푸 11%). 시판 샴푸는 농도가 더 낮을 수 있어요.',
    caution: '오일 알레르기가 있으면 피하세요.', doi: '10.1067/mjd.2002.122734',
  },
  {
    key: 'caffeine', name: '카페인', en: 'Caffeine', kind: 'look', symptoms: [], grade: 'C', icon: ic.caffeine,
    short: '탈모 샴푸에 많이 들어가요',
    what: '모낭을 자극한다고 알려져 있어요.',
    evidence: '남성형 탈모에 카페인을 바른 연구들을 모아 봤지만, 효과를 판단하기엔 근거가 부족했어요.',
    caution: '탈모 치료를 대신하지 않아요.', doi: '10.1111/ddg.13271',
  },
  {
    key: 'biotin', name: '비오틴', en: 'Biotin', kind: 'look', symptoms: [], grade: 'C', icon: ic.biotin,
    short: '탈모 고시 성분이에요',
    what: '머리카락과 손톱에 필요한 비타민이에요.',
    evidence: '결핍이 있는 사람에게만 효과가 보고됐어요. 건강한 사람에게 효과가 있다는 근거는 부족해요.',
    doi: '10.1159/000462981',
  },
  {
    key: 'menthol', name: '멘톨', en: 'Menthol', kind: 'look', symptoms: [], grade: '—', icon: ic.menthol,
    short: '시원하게 해줘요',
    what: '시원한 느낌을 줘요. 가려움이 잠깐 덜 느껴질 수 있어요.',
    evidence: '두피 상태를 바꾼다는 연구는 찾지 못했어요.',
    caution: '민감하면 따가울 수 있어요.',
  },
  {
    key: 'ketoconazole', name: '케토코나졸', en: 'Ketoconazole', kind: 'pharmacy', symptoms: ['dandruff', 'redness'], grade: 'A', icon: ic.ketoconazole,
    short: '약국에서 사는 비듬 약 샴푸',
    what: '비듬균을 줄이는 약 성분이에요. 처방 없이 약국에서 살 수 있어요. (예: 니조랄)',
    evidence: '51개 시험(9,052명)을 모은 체계적 고찰에서 2% 케토코나졸이 가짜 약보다 효과가 있었어요.',
    caution: '상처나 염증이 있는 두피, 짓무른 곳에는 쓰지 않아요.',
    pharmacy: '몇 번 감는지, 몇 분 두는지는 약사에게 물어보세요.', doi: '10.1002/14651858.CD008138.pub3',
  },
  {
    key: 'minoxidil', name: '미녹시딜', en: 'Minoxidil', kind: 'pharmacy', symptoms: [], grade: 'A', icon: ic.minoxidil,
    short: '약국에서 사는 바르는 탈모 약',
    what: '머리카락이 자라는 기간을 늘려요. 처방 없이 약국에서 살 수 있어요.',
    evidence: '남성형·여성형 탈모 진료지침에서 권하는 바르는 약이에요.',
    caution: '여성, 18세 미만, 임신·수유 중에는 5%를 쓰지 않아요. 끊으면 다시 빠질 수 있어요.',
    pharmacy: '나에게 맞는 농도는 약사에게 물어보세요.', doi: '10.1111/jdv.14624',
  },
  {
    key: 'sls', name: '강한 세정 성분 (SLS·ALS)', en: 'Sodium / Ammonium Lauryl Sulfate', kind: 'caution', symptoms: ['redness'], grade: 'B',
    short: '세정력이 강해서 따가울 수 있어요',
    what: '거품이 잘 나는 강한 세정 성분이에요.',
    evidence: '피부 자극 시험의 기준 물질로 쓰일 만큼 자극이 잘 알려져 있어요. 헹궈 내서 모두에게 문제가 되지는 않아요.',
    caution: '붉은기가 있거나 예민하면 이 성분이 없는 제품이 좋아요.', doi: '10.1159/000424309',
  },
  {
    key: 'mit', name: '보존제 알레르기 성분', en: 'Methyl(chloro)isothiazolinone', kind: 'caution', symptoms: ['redness'], grade: 'B',
    short: '알레르기를 일으킬 수 있어요',
    what: '제품이 상하지 않게 하는 보존제예요 (메칠이소치아졸리논 등).',
    evidence: '유럽에서 알레르기가 크게 늘어 규제됐어요. 2022년에도 피부 검사 환자의 2.9%가 반응했고, 대부분 헹궈 내는 제품 때문이었어요.',
    caution: '예전에 화장품 알레르기가 있었다면 피하세요.', doi: '10.1111/cod.14641',
  },
  {
    key: 'fragrance', name: '향료', en: 'Fragrance', kind: 'caution', symptoms: ['redness'], grade: 'B',
    short: '민감하면 자극이 될 수 있어요',
    what: '향을 내요. 거의 모든 샴푸에 들어 있어요.',
    evidence: '향료는 헤어 제품 알레르기의 흔한 원인 중 하나예요.', doi: '10.7759/cureus.58054',
  },
  {
    key: 'allergen_fragrance', name: '알레르기 표시 향 성분', en: 'Labelled fragrance allergens', kind: 'caution', symptoms: ['redness'], grade: 'B',
    short: '향 성분 25종이에요',
    what: '리모넨, 리날룰처럼 일정량 넘게 들면 전성분에 따로 적게 되어 있는 향 성분이에요.',
    evidence: '향료와 같은 기준으로 정보만 보여드려요.', doi: '10.7759/cureus.58054',
  },
];

export const INGREDIENT: Record<IngredientKey, Ingredient> = Object.fromEntries(INGREDIENTS.map((i) => [i.key, i])) as Record<IngredientKey, Ingredient>;

export const GRADE_TEXT: Record<Grade, string> = {
  A: '여러 연구를 모은 근거가 있어요',
  B: '사람 대상 비교 시험이 있어요',
  C: '작은 연구나 피부 연구뿐이에요',
  '—': '효과를 따로 연구하지 않았어요',
};

/** 이 증상에 도움 되는 화장품 성분 (내 유형 추천 줄) */
export function ingredientsFor(symptoms: SymptomKey[]): Ingredient[] {
  return INGREDIENTS.filter((i) => i.kind === 'look' && i.symptoms.some((s) => symptoms.includes(s)));
}
