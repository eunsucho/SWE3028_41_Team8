// 성분 사전 v0.3 (2026-11-25, 전문가 검토 전 초안). 근거는 PubMed에서 확인한 논문만 쓴다.
// v0.3 근거·결정: docs/research/ingredients-1125/README.md. 정보용 성분(verdict 'info')과 주의 세기(strength) 추가.
// 원본은 Supabase ingredients 표(0005_catalog.sql, 0007_dictionary_v03.sql). 이 파일은 앱에 넣어 두는 예비본이고, 화면은 data/catalog.ts를 통해 읽는다.
// 화면 문구 원칙: "~해요"로 짧게, "치료·개선·예방"은 쓰지 않는다. 의약품에는 늘 "약사에게 물어보세요".
import type { ImageSourcePropType } from 'react-native';

import type { SymptomKey } from '@/domain/symptoms';

/** 앱에 그림까지 있는 성분. DB에서 새 성분을 추가할 수 있으므로 IngredientKey는 아무 문자열도 받는다 */
export type KnownIngredientKey =
  | 'piroctone' | 'climbazole' | 'zpt' | 'salicylic' | 'panthenol' | 'niacinamide' | 'teatree' | 'caffeine' | 'biotin' | 'menthol'
  | 'ketoconazole' | 'minoxidil'
  | 'sls' | 'mit' | 'fragrance' | 'allergen_fragrance';
export type IngredientKey = KnownIngredientKey | (string & {});

export type IngredientKind = 'look' | 'pharmacy' | 'caution';
export type Grade = 'A' | 'B' | 'C' | '—';
/** 판정에 쓰는 성분(use) / 들었다는 정보만 보여 주는 성분(info: 근거가 약하거나 거의 모든 제품에 있음) */
export type IngredientVerdict = 'use' | 'info';
/** 주의 성분 세기: strong은 자극 고민 판정에 반영, weak은 이유 목록에 참고로만 */
export type CautionStrength = 'strong' | 'weak';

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
  /** 없으면 'use' */
  verdict?: IngredientVerdict;
  /** 주의 성분만 */
  strength?: CautionStrength;
};

/** 성분 그림 (DB에는 그림이 없고 키로 찾는다) */
export const ICONS: Partial<Record<string, ImageSourcePropType>> = {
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
    key: 'piroctone', name: '피록톤올아민', en: 'Piroctone Olamine', kind: 'look', symptoms: ['dandruff'], grade: 'B', icon: ICONS.piroctone,
    short: '비듬균을 줄여요',
    what: '비듬을 만드는 곰팡이(말라세지아)가 덜 자라게 해요. 비듬 샴푸에 자주 들어가는 성분이고, 거품을 두피에 잠시 두었다가 헹구라고 안내하는 제품이 많아요. 비듬과 가려움이 함께 있는 두피에 맞아요.',
    evidence: '비듬이 있는 사람들에게 피록톤올아민 샴푸와 징크피리치온 샴푸를 나눠 쓰게 한 시험에서 두 샴푸 모두 비듬이 비슷하게 줄었어요. 비듬과 함께 가려움도 줄었다는 연구가 있어요.',
    caution: '드물게 따갑거나 붉어질 수 있어요.', doi: '10.1111/j.1468-2494.2010.00623.x',
  },
  {
    key: 'climbazole', name: '클림바졸', en: 'Climbazole', kind: 'look', symptoms: ['dandruff'], grade: 'B', icon: ICONS.climbazole,
    short: '비듬균을 줄여요',
    what: '비듬을 만드는 곰팡이(말라세지아)가 덜 자라게 해요. 피록톤올아민, 징크피리치온과 함께 비듬 샴푸에 많이 쓰이는 성분이에요. 비듬과 가려움이 있는 두피에 맞아요.',
    evidence: '클림바졸이 든 샴푸를 징크피리치온 샴푸와 견주어 본 시험이 있어요. 비듬이 있는 사람이 썼을 때 비듬과 가려움이 함께 줄었다는 연구가 있어요.',
    caution: '드물게 자극이 있을 수 있어요.', doi: '10.1111/jocd.16219',
  },
  {
    key: 'zpt', name: '징크피리치온', en: 'Zinc Pyrithione', kind: 'look', symptoms: ['dandruff'], grade: 'B', icon: ICONS.zpt,
    short: '비듬균을 줄여요',
    what: '비듬을 만드는 곰팡이(말라세지아)가 덜 자라게 해요. 헹군 뒤에도 두피 표면에 아주 얇게 남아서 작용해요. 오래전부터 비듬 샴푸에 쓰여 온 대표 성분이에요.',
    evidence: '다른 비듬 샴푸를 시험할 때 견주는 기준으로 쓰일 만큼 많이 연구된 성분이에요. 이 샴푸를 3주 쓴 뒤 두피의 가려움과 가려움을 일으키는 물질(히스타민)이 함께 줄었다는 연구가 있어요.',
    doi: '10.2340/00015555-1073',
  },
  {
    key: 'salicylic', name: '살리실산', en: 'Salicylic Acid', kind: 'look', symptoms: ['flake', 'oil'], grade: 'B', icon: ICONS.salicylic,
    short: '각질을 떼어내요',
    what: '두피에 붙은 각질을 부드럽게 풀어서 떨어지게 해요. 각질이 하얗게 일어나거나 기름기와 각질이 뭉친 두피에 맞아요. 샴푸에는 적은 양이 들어가고, 바로 헹궈 내요.',
    evidence: '살리실산이 든 샴푸로 4주 동안 두피 각질과 붉은기가 줄었다는 비교 시험이 있어요.',
    caution: '두피가 건조하거나 갈라졌으면 따가울 수 있어요.', doi: '10.1111/j.1473-2165.2009.00460.x',
  },
  {
    key: 'panthenol', name: '판테놀', en: 'Panthenol', kind: 'look', symptoms: ['redness', 'flake'], grade: 'C', icon: ICONS.panthenol,
    short: '두피 보호막을 도와요',
    what: '피부가 수분을 붙잡고 보호막이 다시 채워지도록 도와요. 덱스판테놀도 같은 성분이에요.',
    evidence: '세정 성분으로 자극한 피부에 판테놀 크림을 바르니 보호막이 더 빨리 돌아왔다는 연구가 존재해요 (두피만 대상으로 한 연구는 아니에요)',
    caution: '드물게 알레르기가 있을 수 있어요.', doi: '10.1080/09546630212345674',
  },
  {
    key: 'niacinamide', name: '나이아신아마이드', en: 'Niacinamide', kind: 'look', symptoms: ['oil'], grade: 'C', icon: ICONS.niacinamide,
    short: '기름기를 잡아줘요',
    what: '피지가 지나치게 나오는 것을 줄이는 데 도움을 줘요. 비타민 B3의 한 형태로, 얼굴 화장품에도 널리 쓰여요. 기름기가 많은 두피에 맞아요.',
    evidence: '2% 나이아신아마이드를 얼굴에 4주 발랐더니 피지가 줄었다는 연구가 존재해요 (두피를 대상으로 한 연구는 아니에요)',
    doi: '10.1080/14764170600717704',
  },
  {
    key: 'teatree', name: '티트리', en: 'Tea Tree Leaf Oil', kind: 'look', symptoms: ['dandruff', 'bump'], grade: 'B', icon: ICONS.teatree,
    short: '비듬균을 줄이는 오일',
    what: '티트리 나무 잎에서 얻은 오일로, 비듬을 만드는 곰팡이가 덜 자라게 해요. 비듬이나 뾰루지가 신경 쓰이는 두피에 쓰여요. 샴푸에는 보통 적은 양이 들어가요.',
    evidence: '연구에 따르면 비듬이 있는 사람을 두 무리로 나눠 한쪽은 5% 티트리 샴푸를, 다른 쪽은 티트리만 뺀 같은 샴푸(위약)를 4주 쓰게 했어요. 티트리 샴푸 쪽은 비듬 점수가 41% 줄었고, 티트리를 뺀 샴푸 쪽은 11% 줄었어요. 시판 샴푸는 농도가 이보다 낮을 수 있어요.',
    caution: '오일 알레르기가 있으면 피하세요.', doi: '10.1067/mjd.2002.122734',
  },
  {
    key: 'caffeine', name: '카페인', en: 'Caffeine', kind: 'look', symptoms: [], grade: 'C', icon: ICONS.caffeine,
    short: '탈모 샴푸에 많이 들어가요',
    what: '모낭을 자극한다고 알려져 있어요.',
    evidence: '남성형 탈모에 카페인을 바른 연구를 모아 봤더니, 실험실에서 모낭을 키워 본 연구가 많고 사람을 대상으로 제대로 비교한 시험은 적고 규모도 작았어요. 그래서 실제로 머리카락이 덜 빠지는지는 아직 판단하기 어려워요.',
    caution: '탈모 치료를 대신하지 않아요.', doi: '10.1111/ddg.13271',
  },
  {
    key: 'biotin', name: '비오틴', en: 'Biotin', kind: 'look', symptoms: [], grade: 'C', icon: ICONS.biotin,
    short: '탈모 고시 성분이에요',
    what: '머리카락과 손톱을 만드는 데 필요한 비타민(비타민 B7)이에요. 몸에 부족하면 머리카락이 가늘어지거나 빠질 수 있어요. 샴푸에는 탈모 증상 완화 기능성 원료로 들어가요.',
    evidence: '결핍이 있는 사람에게만 효과가 보고됐어요. 건강한 사람에게 효과가 있다는 근거는 부족해요.',
    doi: '10.1159/000462981',
  },
  {
    key: 'menthol', name: '멘톨', en: 'Menthol', kind: 'look', symptoms: [], grade: 'C', icon: ICONS.menthol, verdict: 'info',
    short: '시원하게 해줘요',
    what: '박하에서 얻는 성분으로, 두피에 시원한 느낌을 줘요. 감은 뒤 상쾌한 느낌을 주려고 넣는 경우가 많아요. 탈모 증상 완화 기능성 원료(엘-멘톨)로도 쓰여요.',
    evidence: '팔 피부 실험 2개에서 가려움이 줄었다는 결과와 아니라는 결과 모두가 존재하며, 아직 두피 연구는 없어요.',
    caution: '민감하면 따가울 수 있어요.', doi: '10.1007/BF02530092',
  },
  {
    key: 'ketoconazole', name: '케토코나졸', en: 'Ketoconazole', kind: 'pharmacy', symptoms: ['dandruff', 'redness'], grade: 'A', icon: ICONS.ketoconazole,
    short: '약국에서 사는 비듬 약 샴푸',
    what: '비듬을 만드는 곰팡이를 줄이는 약 성분이에요. 처방 없이 약국에서 살 수 있는 약 샴푸에 들어 있어요(예: 니조랄). 일반 비듬 샴푸로 나아지지 않을 때 약사와 상담해 볼 수 있어요.',
    evidence: '지루피부염(비듬이 심하고 붉어지는 두피 피부염) 시험 51개, 9,052명의 결과를 한데 모아 분석한 연구가 있어요. 2% 케토코나졸은 약 성분만 뺀 같은 제품(위약)보다 증상을 더 줄였어요. 여러 시험을 모은 결과라 근거가 튼튼한 편이에요.',
    caution: '상처나 염증이 있는 두피, 짓무른 곳에는 쓰지 않아요.',
    pharmacy: '몇 번 감는지, 몇 분 두는지는 약사에게 물어보세요.', doi: '10.1002/14651858.CD008138.pub3',
  },
  {
    key: 'minoxidil', name: '미녹시딜', en: 'Minoxidil', kind: 'pharmacy', symptoms: [], grade: 'A', icon: ICONS.minoxidil,
    short: '약국에서 사는 바르는 탈모 약',
    what: '머리카락이 자라는 기간을 늘리고 가늘어진 머리카락이 굵어지도록 돕는 바르는 약이에요. 처방 없이 약국에서 살 수 있어요. 효과를 보려면 몇 달 동안 꾸준히 발라야 해요.',
    evidence: '남성형 탈모와 여성형 탈모 진료지침에서 모두 권하는 바르는 약이에요. 여러 시험에서 약 성분을 뺀 같은 용액(위약)보다 머리카락이 더 늘었어요.',
    caution: '여성, 18세 미만, 임신·수유 중에는 5%를 쓰지 않아요. 끊으면 다시 빠질 수 있어요.',
    pharmacy: '나에게 맞는 농도는 약사에게 물어보세요.', doi: '10.1111/jdv.14624',
  },
  {
    key: 'sls', name: '강한 세정 성분 (SLS·ALS)', en: 'Sodium / Ammonium Lauryl Sulfate', kind: 'caution', symptoms: ['redness'], grade: 'B', strength: 'strong',
    short: '세정력이 강해서 따가울 수 있어요',
    what: '거품이 잘 나고 기름을 잘 씻어 내는 강한 세정 성분이에요. 값이 싸서 많은 샴푸에 쓰여요. 두피가 예민하면 따갑거나 붉어질 수 있어요.',
    evidence: '사람 피부에 직접 붙여 비교한 시험에서 순한 세정 성분(SLES)보다 자극이 뚜렷하고 오래갔어요. 샴푸는 바로 헹궈 내서 피부에 닿는 시간이 짧아 자극이 덜할 수 있지만, 붉은기가 있거나 예민한 두피에는 자극이 될 수 있어요.',
    caution: '붉은기가 있거나 예민하면 이 성분이 없는 제품이 좋아요.', doi: '10.1034/j.1600-0536.2003.480105.x',
  },
  {
    key: 'mit', name: '보존제 알레르기 성분', en: 'Methyl(chloro)isothiazolinone', kind: 'caution', symptoms: ['redness'], grade: 'B', strength: 'strong',
    short: '알레르기를 일으킬 수 있어요',
    what: '제품이 상하지 않게 하는 보존제예요 (메칠이소치아졸리논 등).',
    evidence: '헹궈 내는 비누에 조금만 들어도 이 성분에 대한 알레르기가 있는 사람 대부분이 반응했어요. 2022년 유럽 피부 검사 환자의 2.9%가 반응했어요.',
    caution: '예전에 화장품 알레르기가 있었다면 피하세요.', doi: '10.1111/bjd.13751',
  },
  {
    key: 'fragrance', name: '향료', en: 'Fragrance', kind: 'caution', symptoms: ['redness'], grade: 'A', strength: 'weak',
    short: '향 알레르기가 있으면 피하세요',
    what: '향을 내요. 거의 모든 샴푸에 들어 있어요.',
    evidence: '일반인의 3.5%가 향료 알레르기가 있어요. 헹궈 내는 샴푸 속 향료로 직접 시험한 연구는 찾지 못했어요.',
    doi: '10.1111/cod.13119',
  },
  {
    key: 'allergen_fragrance', name: '알레르기 표시 향 성분', en: 'Labelled fragrance allergens', kind: 'caution', symptoms: ['redness'], grade: 'B', strength: 'weak',
    short: '향 성분 25종이에요',
    what: '리모넨, 리날룰처럼 알레르기를 일으킬 수 있어서 일정량 넘게 들면 전성분에 이름을 따로 적어야 하는 향 성분이에요. 모두 25종이 정해져 있어요. 향 알레르기가 있었다면 전성분에서 이 이름들을 확인해 보세요.',
    evidence: '성분마다 알레르기를 일으키는 정도가 크게 달라요. 피부 검사 연구에서 하이드록시시트로넬알은 반응한 사람이 많은 편이었고, 리날룰과 리모넨은 적은 편이었어요. 이름이 적혀 있다고 모두 위험한 건 아니에요.',
    doi: '10.1111/j.1600-0536.2007.01088.x',
  },
  {
    key: 'capb', name: '코카미도프로필베타인', en: 'Cocamidopropyl Betaine', kind: 'caution', symptoms: [], grade: 'B', strength: 'weak',
    short: '드물게 알레르기가 생겨요',
    what: '순한 편인 거품 세정 성분이에요. 샴푸 대부분에 들어 있어요.',
    evidence: '원료에 섞인 불순물 때문에 드물게 알레르기가 생겨요. 두피 알레르기 사례 모음에서 7%를 차지했어요.',
    doi: '10.1097/DER.0000000000000844',
  },

  // ───── v0.3 추가 (2026-11-25) ─────
  {
    key: 'urea', name: '우레아', en: 'Urea', kind: 'look', symptoms: ['flake'], grade: 'B',
    short: '각질을 부드럽게 해요',
    what: '피부 속 보습 성분과 같은 물질이에요. 적게 들어가면 수분을 붙잡고, 많이 들어가면 각질을 부드럽게 해요. 각질이 일어나고 건조한 두피에 맞아요.',
    evidence: '두피 건선이 있는 사람이 우레아 5%와 살리실산이 함께 든 샴푸를 4주 쓴 시험에서, 이 성분들을 뺀 같은 샴푸(위약)를 쓴 사람보다 증상 점수가 더 줄었어요.',
    caution: '상처나 갈라진 곳에는 따가울 수 있어요.', doi: '10.1111/jocd.15693',
  },
  {
    key: 'ceramide', name: '세라마이드', en: 'Ceramide', kind: 'look', symptoms: [], grade: 'C', verdict: 'info',
    short: '피부 보호막 성분이에요',
    what: '피부 각질 사이를 메우는 지질이에요. 벽돌 사이를 채우는 시멘트처럼 수분이 날아가지 않게 막아 줘요. 비듬이 있는 두피에서는 이 성분이 적다고 알려져 있어요.',
    evidence: '건조한 두피에 비슷한 성분의 로션을 4주 바른 작은 연구가 있어요. 샴푸에는 아주 적게 들어 있는 경우가 많아요.',
    doi: '10.2147/CCID.S158428',
  },
  {
    key: 'hyaluronic', name: '히알루론산', en: 'Hyaluronic Acid / Sodium Hyaluronate', kind: 'look', symptoms: [], grade: 'C', verdict: 'info',
    short: '수분을 붙잡아 줘요',
    what: '히알루론산은 물을 많이 머금는 보습 성분이에요. 원래 피부 속에 있는 성분이고, 샴푸에는 감은 뒤 두피가 당기지 않게 하려고 넣어요. 전성분에는 소듐하이알루로네이트라고 적혀 있기도 해요.',
    evidence: '얼굴과 다리 피부에 바른 비교 시험에서 수분이 늘었어요. 두피나 샴푸로 본 연구는 없어요.',
    doi: '10.1007/s00403-024-03003-2',
  },
  {
    key: 'centella', name: '병풀', en: 'Centella Asiatica', kind: 'look', symptoms: [], grade: 'C', verdict: 'info',
    short: '진정 성분으로 자주 써요',
    what: '병풀(시카)에서 얻은 성분이에요. 붉고 예민한 피부를 진정하려고 화장품에 많이 써요. 마데카소사이드, 아시아티코사이드 같은 성분도 병풀에서 나와요.',
    evidence: '얼굴에 바르는 크림 연구만 있고, 다른 성분과 섞인 제품이라 병풀만의 효과는 알기 어려워요.',
    caution: '드물게 알레르기가 있을 수 있어요.', doi: '10.3390/ijerph19063266',
  },
  {
    key: 'licorice', name: '감초', en: 'Licorice Root Extract', kind: 'look', symptoms: [], grade: 'C', verdict: 'info',
    short: '진정에 쓰는 감초 추출물이에요',
    what: '감초 뿌리에서 얻은 성분이에요. 붉고 예민한 피부를 가라앉히려고 화장품에 써요. 샴푸에는 보통 아주 적은 양이 들어가요.',
    evidence: '피부에 바르는 젤 연구가 있어요. 샴푸에는 아주 조금 들어 있는 경우가 많아요.',
    doi: '10.1080/09546630310014369',
  },
  {
    key: 'rosemary_oil', name: '로즈마리 오일', en: 'Rosemary Leaf Oil', kind: 'look', symptoms: [], grade: 'C', verdict: 'info',
    short: '바르는 오일 연구가 있어요',
    what: '로즈마리 잎에서 얻은 오일이에요. 샴푸에는 주로 향을 내려고 조금 넣어요.',
    evidence: '로즈마리 오일을 두피에 매일 6개월 바른 시험이 하나 있어요. 시험이 하나뿐이고 샴푸처럼 바로 헹궈 낼 때는 연구되지 않아서, 샴푸 속 로즈마리가 머리카락에 도움이 되는지는 아직 알 수 없어요.',
    caution: '탈모 약을 대신하지 않아요.',
  },
  {
    key: 'black_bean', name: '검정콩', en: 'Black Soybean Extract', kind: 'look', symptoms: [], grade: 'C', verdict: 'info',
    short: '탈모 샴푸에 자주 들어가요',
    what: '검정콩에서 얻은 추출물이에요. 국내 탈모 샴푸에 자주 들어가요. 다만 두피나 머리카락에 어떤 도움을 주는지는 아직 연구가 거의 없어요.',
    evidence: '10명이 써 본 작은 연구만 있고 비교한 사람이 없어요.',
    doi: '10.3831/KPI.2022.25.1.63',
  },
  {
    key: 'ginseng', name: '인삼', en: 'Panax Ginseng Root Extract', kind: 'look', symptoms: [], grade: '—', verdict: 'info',
    short: '탈모 샴푸에 자주 들어가요',
    what: '인삼 뿌리에서 얻은 추출물이에요. 탈모 샴푸에 자주 들어가지만, 두피에 바르거나 샴푸로 감았을 때의 효과는 아직 연구되지 않았어요.',
    evidence: '먹는 홍삼 연구는 있지만, 두피에 바르거나 감았을 때의 연구는 없어요.',
  },
];


/**
 * 낯선 말 풀이 (성분 상세 화면 맨 아래 '알아 두세요'). 성분 글(한 줄·하는 일·근거)에 이 말이 있으면 보여 준다.
 * DB 글에도 그대로 적용된다 (표에 칸을 늘리지 않으려고 앱에서 찾는다).
 */
export const FOOTNOTES: { term: string; text: string }[] = [
  { term: '고시 성분', text: '고시 성분: 식약처가 탈모 증상 완화 기능성 화장품에 쓸 수 있게 정해 둔 원료예요. 이 성분이 들었다고 머리카락이 새로 나는 건 아니에요.' },
  { term: '기능성 원료', text: '기능성 원료: 식약처가 특정 기능성 화장품(예: 탈모 증상 완화)에 쓸 수 있게 정해 둔 원료예요.' },
  { term: '지질', text: '지질: 몸속의 기름 성분이에요. 피부에서는 각질 사이를 채워 수분이 날아가지 않게 해요.' },
  { term: '위약', text: '위약: 시험하려는 성분만 빼고 똑같이 만든 제품이에요. 위약과 비교해야 그 성분 덕분인지 알 수 있어요.' },
];

export function footnotesFor(texts: (string | undefined)[]): string[] {
  const all = texts.filter(Boolean).join(' ');
  return FOOTNOTES.filter((f) => all.includes(f.term)).map((f) => f.text);
}

export const GRADE_TEXT: Record<Grade, string> = {
  A: '여러 연구를 모은 근거가 있어요',
  B: '사람 대상 비교 시험이 있어요',
  C: '작은 연구나 피부 연구뿐이에요',
  '—': '효과를 따로 연구하지 않았어요',
};

