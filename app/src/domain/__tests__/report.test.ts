import { buildHeadline, countChanges, describeTrust, subjectParticle, topicParticle } from '../report';

describe('topicParticle (은/는)', () => {
  it('받침이 있으면 은', () => {
    expect(topicParticle('모낭사이홍반')).toBe('은');
    expect(topicParticle('비듬')).toBe('은');
  });
  it('받침이 없으면 는', () => {
    expect(topicParticle('피지과다')).toBe('는');
    expect(topicParticle('모낭홍반·농포')).toBe('는');
  });
});

describe('buildHeadline', () => {
  it('이전 기록이 없으면 첫 기록 안내', () => {
    expect(buildHeadline({}, false)).toBe('첫 기록이에요. 다음 촬영부터 변화를 비교해요');
  });

  it('모두 그대로면 변화 없음', () => {
    expect(buildHeadline({ oily: 'same', dandruff: 'same' }, true)).toBe('지난 기록과 비교해 큰 변화가 없어요');
  });

  it('좋아진 것과 나빠진 것이 함께 있을 때', () => {
    expect(
      buildHeadline({ oily: 'improved', sensitive: 'worsened', dandruff: 'same' }, true),
    ).toBe('지성은 좋아지고, 민감성은 나빠졌어요');
  });

  it('좋아진 것이 여러 개면 쉼표로 묶고 마지막 이름에 조사', () => {
    expect(buildHeadline({ oily: 'improved', dandruff: 'improved' }, true)).toBe('지성, 비듬성은 좋아졌어요');
  });

  it('나빠진 것만 있을 때', () => {
    expect(buildHeadline({ dry: 'worsened' }, true)).toBe('건성은 나빠졌어요');
  });

  it('한쪽만 있을 때 3개 이상이면 앞의 하나와 나머지 개수로 줄인다', () => {
    expect(buildHeadline({ oily: 'worsened', dry: 'worsened', dandruff: 'worsened' }, true)).toBe(
      '지성 외 2개는 나빠졌어요',
    );
  });

  it('양쪽이 함께 있으면 각각 2개부터 줄인다 (한 줄 안에 읽히게)', () => {
    expect(
      buildHeadline({ oily: 'improved', dry: 'improved', dandruff: 'worsened', inflammatory: 'worsened' }, true),
    ).toBe('지성 외 1개는 좋아지고, 비듬성 외 1개는 나빠졌어요');
  });

  it('이름 순서는 타입 표시 순서를 따른다', () => {
    expect(buildHeadline({ dry: 'improved', oily: 'improved' }, true)).toBe('지성, 건성은 좋아졌어요');
  });
});

describe('countChanges', () => {
  it('좋아짐·나빠짐·그대로 개수', () => {
    expect(countChanges({ a: 'improved', b: 'worsened', c: 'same', d: 'same', e: 'same' })).toEqual({
      improved: 1,
      worsened: 1,
      same: 3,
    });
  });
});

describe('subjectParticle (이/가)', () => {
  it('받침에 따라 이/가', () => {
    expect(subjectParticle('비듬')).toBe('이');
    expect(subjectParticle('피지과다')).toBe('가');
  });
});

describe('describeTrust (사진 상태·확신)', () => {
  it('선명하고 밝기 적당, 확신 높으면 good', () => {
    expect(describeTrust({ focus: 0.7, brightness: 0.5 }, 0.7)).toEqual({ photo: '선명 · 밝기 적당', confidence: '높음', level: 'good' });
  });
  it('조금 흐리고 확신 보통이면 fair', () => {
    expect(describeTrust({ focus: 0.35, brightness: 0.5 }, 0.45)).toMatchObject({ photo: '조금 흐림 · 밝기 적당', confidence: '보통', level: 'fair' });
  });
  it('흐리고 어둡고 확신 낮으면 low', () => {
    expect(describeTrust({ focus: 0.1, brightness: 0.2 }, 0.2)).toMatchObject({ photo: '흐림 · 어두움', confidence: '낮음', level: 'low' });
  });
  it('값이 없어도 깨지지 않는다', () => {
    expect(describeTrust(null, null).level).toBe('low');
  });
});
