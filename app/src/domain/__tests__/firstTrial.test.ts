import { concernCheck, concernMatch, itsA, mySymptoms, shampooMatch } from '../firstTrial';

describe('concernCheck (첫 결과에서 고민을 사진으로 답하기)', () => {
  it('고른 고민의 단계로 답한다', () => {
    expect(concernCheck('oil', { oil: 1.8 })).toEqual({ title: '고민하신 기름기', body: '사진에서도 꽤 보여요.', level: 2 });
    expect(concernCheck('oil', { oil: 0.9 })?.body).toBe('사진에서도 조금 보여요.');
    expect(concernCheck('oil', { oil: 0.2 })?.body).toBe('사진에서는 걱정보다 괜찮아요.');
  });
  it('각질·비듬은 둘 중 큰 쪽', () => {
    expect(concernCheck('flake', { flake: 0.2, dandruff: 1.6 })?.level).toBe(2);
  });
  it('머리카락 빠짐은 사진 한 장으로 판단하지 않는다', () => {
    expect(concernCheck('hair', {})?.level).toBeNull();
  });
  it('딱히 없음·모름은 null', () => {
    expect(concernCheck('none', { oil: 2 })).toBeNull();
    expect(concernCheck(undefined, { oil: 2 })).toBeNull();
  });
});

describe('shampooMatch (성분 궁합)', () => {
  const sym = (k: string) => (['sls', 'fragrance', 'mit'].includes(k) ? ['redness' as const] : []);
  it('추천 성분이 있고 걸리는 주의 성분이 없으면 잘 맞아요', () => {
    const m = shampooMatch({ look: ['salicylic', 'menthol'], caution: ['fragrance'] }, ['salicylic'], sym, ['oil']);
    expect(m).toEqual({ verdict: 'good', helpful: ['salicylic'], risky: [] });
  });
  it('붉은기가 있으면 향료가 주의로 걸린다', () => {
    expect(shampooMatch({ look: ['salicylic'], caution: ['fragrance'] }, ['salicylic'], sym, ['oil', 'redness']).verdict).toBe('ok');
    expect(shampooMatch({ look: [], caution: ['fragrance'] }, ['salicylic'], sym, ['redness']).verdict).toBe('poor');
    expect(shampooMatch({ look: ['salicylic'], caution: ['fragrance', 'sls'] }, ['salicylic'], sym, ['redness']).verdict).toBe('poor');
  });
  it('도움도 주의도 없으면 보통', () => {
    expect(shampooMatch({ look: ['biotin'], caution: [] }, ['salicylic'], sym, ['oil']).verdict).toBe('ok');
  });
  it('내가 신경 쓸 증상 = 보이는 증상 + 고민', () => {
    expect(mySymptoms({ redness: 1.2, oil: 0.1 }, 'oil').sort()).toEqual(['oil', 'redness']);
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
