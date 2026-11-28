// 성분으로 샴푸 찾기: 나에게 좋은 성분을 고르면, 그 성분이 든 샴푸를 많이 든 순으로 보여 준다.
// 성분 사전의 반대 방향 (성분 → 샴푸). 화면과 무관한 규칙만 여기 둔다 (테스트: __tests__/shampooFinder.test.ts).
// 약국 성분(의약품)은 고를 수 없고, 약국 성분이 든 제품은 목록에 넣지 않는다 (약사법 제44조·제61조의2, 구매 링크도 없음).

type ProductLike = { brand: string; name: string; look: string[]; caution: string[] };
type ConcernLike = { judge: 'help' | 'avoid' | 'none'; ingredients: { key: string; role: 'help' | 'avoid' | 'info' }[] };

export type ShampooHit<P extends ProductLike = ProductLike> = {
  product: P;
  /** 고른 성분 중 이 샴푸에 든 것 (고른 순서) */
  matched: string[];
  /** 이 샴푸에 든 조심할 성분 중 강한 것 */
  strongCautions: string[];
  /** 이 샴푸에 든 조심할 성분 전체 */
  cautions: string[];
};

/**
 * 나에게 좋은 성분 (처음 골라 둘 칩).
 * 1) 첫 체험에서 고른 고민이 '도움 성분으로 판정하는 고민'이면 그 도움 성분 먼저
 * 2) 그다음 최근 두피 유형의 추천 성분 (Supabase recommendations 표)
 * 고를 수 있는 성분(찾아볼 성분, 판정에 쓰는 것)만, 중복 없이. 기록도 고민도 없으면 빈 배열 → 화면에서 직접 고른다.
 */
export function goodKeysFor(
  concern: ConcernLike | null | undefined,
  typeKeys: string[],
  selectable: (key: string) => boolean,
): string[] {
  const fromConcern = concern && concern.judge === 'help' ? concern.ingredients.filter((i) => i.role === 'help').map((i) => i.key) : [];
  return [...new Set([...fromConcern, ...typeKeys])].filter(selectable);
}

/**
 * 고른 성분이 하나라도 든 샴푸를 순위대로.
 * 고른 성분이 많이 든 순 → 강한 주의 성분이 적은 순 → 주의 성분이 적은 순 → 이름 순.
 * 약국 성분이 든 제품은 뺀다. 고른 성분이 없으면 빈 목록.
 */
export function rankShampoos<P extends ProductLike>(
  products: P[],
  selected: string[],
  opts: { strength: (key: string) => 'strong' | 'weak' | undefined; isPharmacy: (key: string) => boolean },
): ShampooHit<P>[] {
  if (!selected.length) return [];
  const hits: ShampooHit<P>[] = [];
  for (const product of products) {
    if ([...product.look, ...product.caution].some(opts.isPharmacy)) continue;
    const matched = selected.filter((k) => product.look.includes(k));
    if (!matched.length) continue;
    const cautions = [...product.caution];
    hits.push({ product, matched, cautions, strongCautions: cautions.filter((k) => opts.strength(k) === 'strong') });
  }
  return hits.sort((a, b) =>
    b.matched.length - a.matched.length
    || a.strongCautions.length - b.strongCautions.length
    || a.cautions.length - b.cautions.length
    || `${a.product.brand} ${a.product.name}`.localeCompare(`${b.product.brand} ${b.product.name}`, 'ko'));
}
