import { CONCERNS, concernsForType } from '@/data/concerns';
import { concernMatch, itsA, photoSentence, shampooSubtitle, scoreSteps, STAR_CONCERN, typeReveal, wheelOrder } from '../firstTrial';
import type { ScalpType } from '../scalpType';

describe('typeReveal (W1 유형 공개)', () => {
  it('유형 제목과 설명 + 사진에서 보인 증상', () => {
    expect(typeReveal('oily', { oil: 1.8, redness: 0.9, flake: 0.1 })).toEqual({
      title: '지성이에요',
      body: '기름이 빨리 차는 두피예요. 사진에서 기름기가 꽤 보이고, 붉은기는 조금 있어요.',
    });
    expect(typeReveal('normal', { oil: 0.2 }).title).toBe('양호예요');
  });
  it('증상은 심한 순으로 두 개까지, 받침에 맞는 조사', () => {
    expect(photoSentence({ flake: 0.8 })).toBe('사진에서 각질이 조금 보여요.');
    expect(photoSentence({ oil: 0.6, dandruff: 2.7, bump: 1.6 })).toBe('사진에서 비듬이 많이 보이고, 뾰루지는 꽤 있어요.');
    expect(photoSentence({ oil: 0.1, redness: 0.2 })).toBe('사진에서 다섯 가지 모두 양호해요.');
  });
});

describe('scoreSteps (첫 결과 공개)', () => {
  const text = (d: Parameters<typeof scoreSteps>[0]) => scoreSteps(d).map((x) => x.text);
  it('양호한 것을 묶고, 나머지는 점수가 높은 것부터', () => {
    const steps = scoreSteps({ bump: 0.1, dandruff: 0.2, flake: 0.3, hair: 0.4, redness: 1.1, oil: 2.1 });
    expect(steps.map((x) => x.text)).toEqual([
      '두피 분석이 끝났어요', '뾰루지, 비듬, 각질은\n거의 없어요', '탈모 징후도 거의 없어요', '붉은기는 조금 있는 편이에요', '기름기가 가장 많이 보여요', '기름진 두피는 흔해요',
    ]);
    expect(steps.flatMap((x) => x.keys).sort()).toEqual(['bump', 'dandruff', 'flake', 'hair', 'oil', 'redness']);
  });
  it('사진 100장 이야기는 기름기가 가장 많고 중등도 이상일 때만', () => {
    expect(text({ oil: 1.3 })).not.toContain('기름진 두피는 흔해요');
    expect(text({ oil: 2, redness: 2.4 })).not.toContain('기름진 두피는 흔해요');
  });
  it('하나만 눈에 띄거나 탈모만 눈에 띌 때', () => {
    expect(text({ dandruff: 2 })).toEqual(['두피 분석이 끝났어요', '비듬은 많은 편이에요']);
    expect(text({ oil: 0.2, hair: 1.6 })).toEqual(['두피 분석이 끝났어요', '기름기는\n거의 없어요', '탈모 징후가 보여요']);
  });
});

describe('wheelOrder (W2 유형별 고민 휠)', () => {
  const types: ScalpType[] = ['normal', 'oily', 'dry', 'sensitive', 'dandruff', 'seborrheic', 'inflammatory', 'hair_loss'];
  it('★ 고민이 가운데에서 시작하고 딱히 없어요는 맨 끝', () => {
    for (const t of types) {
      const { items, start } = wheelOrder(concernsForType(CONCERNS, t), t);
      expect(items[start].key).toBe(STAR_CONCERN[t]);
      expect(items[items.length - 1].key).toBe('nothing');
      expect(items).toHaveLength(concernsForType(CONCERNS, t).length);
    }
  });
  it('지성: 오후면 머리가 떡져요가 가운데', () => {
    const { items, start } = wheelOrder(concernsForType(CONCERNS, 'oily'), 'oily');
    expect(items[start].label).toBe('오후면 머리가 떡져요');
    expect(start).toBeGreaterThan(0);
  });
  it('★가 목록에 없으면 순서 그대로 첫 칸', () => {
    expect(wheelOrder([{ key: 'a' }, { key: 'nothing' }, { key: 'b' }], 'oily')).toEqual({ items: [{ key: 'a' }, { key: 'b' }, { key: 'nothing' }], start: 0 });
  });
});

describe('shampooSubtitle (W3)', () => {
  it('성분으로 판정하는 고민이면 그 고민을 말한다', () => {
    expect(shampooSubtitle({ label: '오후면 머리가 떡져요', judge: 'help' })).toBe("'오후면 머리가 떡져요'에 맞는지 성분으로 봐 드려요");
    expect(shampooSubtitle({ label: '정수리에서 냄새가 나요', judge: 'none' })).toBe('성분으로 내 두피와의 궁합을 봐 드려요');
    expect(shampooSubtitle(null)).toBe('성분으로 내 두피와의 궁합을 봐 드려요');
  });
});

describe('itsA', () => {
  it('받침에 따라 이에요/예요', () => {
    expect(itsA('지성')).toBe('지성이에요');
    expect(itsA('양호')).toBe('양호예요');
  });
});

describe('concernMatch (고민 기준 궁합, 사전 v0.3)', () => {
  const strength = (k: string) => (k === 'sls' || k === 'mit' ? 'strong' : k === 'fragrance' || k === 'capb' ? 'weak' : undefined) as 'strong' | 'weak' | undefined;
  const greasy = { judge: 'help' as const, ingredients: [{ key: 'salicylic', role: 'help' as const }, { key: 'niacinamide', role: 'help' as const }] };
  const redness = { judge: 'help' as const, ingredients: [
    { key: 'panthenol', role: 'help' as const }, { key: 'sls', role: 'avoid' as const }, { key: 'mit', role: 'avoid' as const }, { key: 'centella', role: 'info' as const }] };
  const sting = { judge: 'avoid' as const, ingredients: [{ key: 'sls', role: 'avoid' as const }, { key: 'mit', role: 'avoid' as const }] };
  const itchDandruff = { judge: 'help' as const, needsDandruff: true, ingredients: [{ key: 'piroctone', role: 'help' as const }] };
  const o = { strength, hasDandruff: false };

  it('도움 성분이 있으면 잘 맞아요, 없으면 맞는 성분이 없어요', () => {
    expect(concernMatch({ look: ['salicylic', 'menthol'], caution: ['fragrance'] }, greasy, o)).toMatchObject({ verdict: 'good', helpful: ['salicylic'], weak: ['fragrance'] });
    expect(concernMatch({ look: ['menthol'], caution: [] }, greasy, o).verdict).toBe('missing');
  });
  it('기름기 고민에는 SLS가 있어도 판정에 넣지 않는다 (avoid 목록에 없음)', () => {
    expect(concernMatch({ look: ['salicylic'], caution: ['sls'] }, greasy, o).verdict).toBe('good');
  });
  it('붉은기 고민: 강한 주의가 있으면 도움 성분이 있어도 자극이 될 수 있어요, 향료만으로는 아니다', () => {
    expect(concernMatch({ look: ['panthenol'], caution: ['sls', 'fragrance'] }, redness, o)).toMatchObject({ verdict: 'irritant', irritants: ['sls'] });
    expect(concernMatch({ look: ['panthenol', 'centella'], caution: ['fragrance'] }, redness, o)).toMatchObject({ verdict: 'good', info: ['centella'] });
  });
  it('따가움 고민은 피할 성분만 본다', () => {
    expect(concernMatch({ look: [], caution: ['mit'] }, sting, o).verdict).toBe('irritant');
    expect(concernMatch({ look: [], caution: ['fragrance', 'capb'] }, sting, o).verdict).toBe('clear');
  });
  it('비듬과 함께 가려움: 비듬이 안 보이면 항진균 성분으로 판정하지 않는다', () => {
    expect(concernMatch({ look: ['piroctone'], caution: [] }, itchDandruff, { strength, hasDandruff: true }).verdict).toBe('good');
    expect(concernMatch({ look: ['piroctone'], caution: [] }, itchDandruff, o).verdict).toBe('clear');
    expect(concernMatch({ look: ['piroctone'], caution: ['sls'] }, itchDandruff, o).verdict).toBe('irritant');
  });
  it('판정 안 하는 고민은 none', () => {
    expect(concernMatch({ look: ['salicylic'], caution: ['sls'] }, { judge: 'none', ingredients: [] }, o).verdict).toBe('none');
  });
});
