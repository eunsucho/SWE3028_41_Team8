import { isScalp, SCALP_THRESHOLD, sigmoid } from '../scalp';

describe('두피 판정 (두피 헤드)', () => {
  it('기준은 0.15 (cls_mtl calib.json scalp_threshold)', () => expect(SCALP_THRESHOLD).toBe(0.15));

  it('sigmoid', () => {
    expect(sigmoid(0)).toBe(0.5);
    expect(sigmoid(-10)).toBeLessThan(0.001);
    expect(sigmoid(10)).toBeGreaterThan(0.999);
  });

  it('기준 이상이면 두피, 미만이면 두피가 아니다 (같으면 두피)', () => {
    expect(isScalp(0.16)).toBe(true);
    expect(isScalp(0.15)).toBe(true);
    expect(isScalp(0.14)).toBe(false);
    expect(isScalp(0.05)).toBe(false);
  });

  it('기준을 바꿀 수 있다', () => {
    expect(isScalp(0.4, 0.5)).toBe(false);
    expect(isScalp(0.4, 0.35)).toBe(true);
  });

  it('"이 사진으로 계속"(skip)이면 두피가 아니라고 나와도 통과', () => {
    expect(isScalp(0.01, 0.3, true)).toBe(true);
  });

  it('확률을 모르면(모델이 두피 값을 안 냄) 막지 않는다', () => {
    expect(isScalp(null)).toBe(true);
    expect(isScalp(undefined)).toBe(true);
    expect(isScalp(Number.NaN)).toBe(true);
  });
});
