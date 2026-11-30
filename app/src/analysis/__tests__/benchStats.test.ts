import { maxAbsDiff, summarize } from '../benchStats';

describe('summarize', () => {
  it('비었으면 null', () => expect(summarize([])).toBeNull());

  it('홀수 개: 중앙값은 가운데 값', () => {
    const s = summarize([5, 1, 3])!;
    expect(s.median).toBe(3);
    expect(s.mean).toBe(3);
    expect(s.min).toBe(1);
    expect(s.max).toBe(5);
  });

  it('짝수 개: 중앙값은 가운데 두 값의 평균', () => expect(summarize([1, 2, 3, 10])!.median).toBe(2.5));

  it('표본 표준편차', () => expect(summarize([2, 4, 4, 4, 5, 5, 7, 9])!.std).toBeCloseTo(2.138, 3));

  it('1개면 표준편차 0', () => expect(summarize([7])!.std).toBe(0));

  it('p95는 20개 중 19번째', () => {
    const v = Array.from({ length: 20 }, (_, i) => i + 1);
    expect(summarize(v)!.p95).toBe(19);
  });
});

describe('maxAbsDiff', () => {
  it('같으면 0', () => expect(maxAbsDiff([0.1, 0.9], [0.1, 0.9])).toBe(0));
  it('가장 큰 차이', () => expect(maxAbsDiff([0.1, 0.9], [0.4, 0.8])).toBeCloseTo(0.3));
});
