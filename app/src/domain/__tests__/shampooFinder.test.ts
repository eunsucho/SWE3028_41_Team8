import { CONCERNS } from '@/data/concerns';
import { INGREDIENTS } from '@/data/ingredients';
import { PRODUCTS } from '@/data/products';
import { goodKeysFor, rankShampoos } from '../shampooFinder';

const KIND = new Map(INGREDIENTS.map((i) => [i.key as string, i]));
const strength = (k: string) => KIND.get(k)?.strength;
const isPharmacy = (k: string) => KIND.get(k)?.kind === 'pharmacy';
const selectable = (k: string) => KIND.get(k)?.kind === 'look' && (KIND.get(k)?.verdict ?? 'use') === 'use';
const concern = (key: string) => CONCERNS.find((c) => c.key === key)!;

const p = (name: string, look: string[], caution: string[] = []) => ({ brand: 'B', name, look, caution });

describe('goodKeysFor (나에게 좋은 성분)', () => {
  it('도움 고민의 도움 성분이 먼저, 유형 추천 성분이 뒤, 중복 없이', () => {
    expect(goodKeysFor(concern('greasy'), ['niacinamide', 'piroctone'], selectable)).toEqual(['salicylic', 'niacinamide', 'piroctone']);
  });
  it('약국 성분(케토코나졸)은 고를 수 없다', () => {
    const keys = goodKeysFor(concern('dandruff_fall'), [], selectable);
    expect(keys).not.toContain('ketoconazole');
    expect(keys).toEqual(expect.arrayContaining(['piroctone', 'climbazole', 'zpt']));
  });
  it('피할 성분만 보는 고민·판단 안 하는 고민은 유형 추천 성분만', () => {
    expect(goodKeysFor(concern('sting'), ['panthenol'], selectable)).toEqual(['panthenol']);
    expect(goodKeysFor(concern('odor'), [], selectable)).toEqual([]);
    expect(goodKeysFor(null, [], selectable)).toEqual([]);
  });
});

describe('rankShampoos (성분 → 샴푸)', () => {
  const opts = { strength, isPharmacy };
  it('고른 성분이 많이 든 순, 같으면 강한 주의 성분이 적은 순', () => {
    const list = [
      p('하나', ['salicylic']),
      p('둘·주의', ['salicylic', 'niacinamide'], ['sls']),
      p('둘', ['salicylic', 'niacinamide'], ['fragrance']),
      p('없음', ['panthenol']),
    ];
    const hits = rankShampoos(list, ['salicylic', 'niacinamide'], opts);
    expect(hits.map((h) => h.product.name)).toEqual(['둘', '둘·주의', '하나']);
    expect(hits[1].strongCautions).toEqual(['sls']);
    expect(hits[0].matched).toEqual(['salicylic', 'niacinamide']);
  });
  it('고른 성분이 없으면 빈 목록, 약국 성분이 든 제품은 뺀다', () => {
    expect(rankShampoos([p('a', ['salicylic'])], [], opts)).toEqual([]);
    expect(rankShampoos([p('약', ['piroctone', 'ketoconazole'])], ['piroctone'], opts)).toEqual([]);
  });
  it('모아 둔 샴푸에서 피록톤올아민이 든 샴푸를 찾는다', () => {
    const hits = rankShampoos(PRODUCTS, ['piroctone'], opts);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((h) => h.product.look.includes('piroctone'))).toBe(true);
  });
});
