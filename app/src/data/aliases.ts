// 전성분 원문 → 성분 사전 키. 제품을 새로 모으면 이 규칙으로 product_ingredients를 붙인다.
// 같은 규칙이 DB ingredient_aliases 표(0007·0008 마이그레이션)에도 들어간다. 정규식은 JS와 Postgres(ARE)에서 똑같이 도는 것만 쓴다
// (앞뒤 보기·\d 같은 줄임 없이). 근거·제외 사례: docs/research/ingredients-1125/31_gap_analysis.md 6장.

export type Alias = { key: string; pattern: string; note?: string };

/**
 * 원문 한 줄 정리: 앞의 '*'(알레르기 표시)는 떼고, 뒤의 '*' 주석·※™®·"(4,000ppm)" 같은 함량 표기는 지운다.
 * 한글 성분명에는 띄어쓰기가 없으므로 공백은 모두 지운다('덱스 판테놀'). 흔한 철자 변형도 맞춘다.
 */
export function normIngredient(raw: string): string {
  return raw
    .replace(/^[\s*]+/, '')
    .replace(/\*.*$/, '')
    .replace(/[※™®]/g, '')
    .replace(/／/g, '/')
    .replace(/\([0-9.,]+ *(ppm|%)\)$/, '')
    .replace(/\s+/g, '')
    .replace(/메칠/g, '메틸')
    .replace(/바이오틴/g, '비오틴');
}

const ALLERGENS = [
  '리날룰', '리모넨', '헥실신남알', '제라니올', '시트로넬올', '시트론넬올', '알파-아이소메틸아이오논',
  '하이드록시시트로넬알', '벤질살리실레이트', '쿠마린', '벤질벤조에이트', '시트랄', '부틸페닐메틸프로피오날', '유제놀', '아이소유제놀',
  '아밀신남알', '아밀신나밀알코올', '신남알', '신나밀알코올', '아니스알코올', '벤질신나메이트', '파네솔',
  '하이드록시아이소헥실3-사이클로헥센카복스알데하이드', '메틸2-옥티노에이트', '참나무이끼추출물', '나무이끼추출물', '벤질알코올',
];

export const ALIASES: Alias[] = [
  { key: 'piroctone', pattern: '^피록?톤올아민$', note: '피톤올아민 오기 포함' },
  { key: 'climbazole', pattern: '^클림바졸$' },
  { key: 'zpt', pattern: '^징크피리치온(액)?$', note: '징크클로라이드·징크피씨에이는 아님' },
  { key: 'salicylic', pattern: '^(살리실릭애씨드|살리실산)', note: '소듐살리실레이트(보존제)·벤질살리실레이트(향)는 아님' },
  { key: 'panthenol', pattern: '^(덱스|디엘-)?판테놀($|\\()', note: '덱스판테놀(판테놀) 같은 병기 포함' },
  { key: 'niacinamide', pattern: '^나이아신아마이드$' },
  { key: 'teatree', pattern: '^티트리잎오일$', note: '근거는 5% 오일. 추출물·잎수는 태그하지 않음' },
  { key: 'caffeine', pattern: '^카페인$' },
  { key: 'biotin', pattern: '^비오틴$' },
  { key: 'menthol', pattern: '^(엘-)?멘톨$|^멘틸락테이트$|민트(잎|잎/줄기|잎/잎/줄기)?오일$', note: '민트 오일도 멘톨 묶음' },
  { key: 'ketoconazole', pattern: '^케토코나졸$' },
  { key: 'minoxidil', pattern: '^미녹시딜$' },
  { key: 'sls', pattern: '^(소듐|암모늄|티이에이-|마그네슘)라우릴설페이트$', note: 'SLES(라우레스)는 주의 아님' },
  { key: 'mit', pattern: '^메틸(클로로)?(이소|아이소)(치아|싸이아|티아)졸리논' },
  { key: 'fragrance', pattern: '^(향료|향|퍼퓸)$' },
  // '아이소/이소', '아이오논/이오논', '신나밀/신나몰' 같은 표기 차이를 함께 받는다
  { key: 'allergen_fragrance', pattern: `^(${ALLERGENS.map((a) => a.replace('아이소', '(아이소|이소)').replace('아이오논', '(아이오논|이오논)')).join('|')})$`,
    note: '식약처 착향제 알레르기 표시 성분' },
  { key: 'capb', pattern: '^코카미도프로필베타인$' },
  { key: 'urea', pattern: '^(우레아|요소)$', note: '하이드록시에틸우레아는 다른 성분' },
  { key: 'ceramide', pattern: '^세라마이드' },
  { key: 'hyaluronic', pattern: '^(소듐|포타슘|하이드롤라이즈드|아세틸레이티드)*(하이알루로|히알루론)', note: '양이온화 컨디셔닝 원료는 아님' },
  { key: 'centella', pattern: '병풀|마데카소사이드|아시아티코사이드|아시아틱애씨드|센텔라' },
  { key: 'licorice', pattern: '감초|글리시리|글리시레' },
  { key: 'rosemary_oil', pattern: '^로즈마리(잎)?오일$' },
  { key: 'black_bean', pattern: '검정콩|흑태|서리태' },
  { key: 'ginseng', pattern: '인삼|홍삼' },
];

const compiled = ALIASES.map((a) => ({ key: a.key, re: new RegExp(a.pattern) }));

/** 전성분 원문 목록 → 들어 있는 사전 키 (ALIASES 순서, 중복 없음) */
export function tagIngredients(full: readonly string[]): string[] {
  const names = full.map(normIngredient);
  return compiled.filter((c) => names.some((n) => c.re.test(n))).map((c) => c.key);
}
