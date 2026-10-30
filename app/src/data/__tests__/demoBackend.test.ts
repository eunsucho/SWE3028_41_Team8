import { fakeResult } from '../demoBackend';

describe('fakeResult (데모 결과)', () => {
  it('항목마다 확률 합이 1이고 음수가 없다', () => {
    for (const id of ['a', 'b', 'c', 'd']) {
      for (const it of Object.values(fakeResult(id).items ?? {})) {
        expect(it.probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 3);
        expect(Math.min(...it.probs)).toBeGreaterThanOrEqual(0);
      }
    }
  });
  it('같은 id는 같은 결과, 다른 id는 단계가 흩어진다', () => {
    expect(fakeResult('x')).toEqual(fakeResult('x'));
    const grades = new Set(Array.from({ length: 20 }, (_, i) => fakeResult(`id-${i}`).items!.excess_sebum.grade));
    expect(grades.size).toBeGreaterThanOrEqual(3);
  });
});
