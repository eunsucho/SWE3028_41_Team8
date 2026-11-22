import { AUTO_CAPTURE, autoCaptureState, trimSamples, type FrameSample } from '../autoCapture';

const B = 0.5;
/** 0.15초 간격 표본 */
function series(values: number[], brightness = B, t0 = 0): FrameSample[] {
  return values.map((sharpness, i) => ({ t: t0 + i * 150, sharpness, brightness }));
}

describe('autoCaptureState', () => {
  test('표본이 없으면 대기', () => {
    expect(autoCaptureState([]).ready).toBe(false);
  });

  test('흐린 화면은 찍지 않는다', () => {
    const s = autoCaptureState(series([20, 25, 30, 28, 30, 29, 31, 30]));
    expect(s.ready).toBe(false);
    expect(s.level).toBe('blurry');
  });

  test('링을 돌려 선명해진 뒤 0.8초 멈추면 찍는다', () => {
    const s = autoCaptureState(series([30, 80, 160, 300, 420, 430, 425, 440, 435, 430, 438]));
    expect(s.level).toBe('sharp');
    expect(s.ready).toBe(true);
    expect(s.progress).toBe(1);
  });

  test('선명해지는 중(아직 0.8초 안 됨)이면 진행만 보인다', () => {
    const s = autoCaptureState(series([30, 80, 300, 420, 430]));
    expect(s.ready).toBe(false);
    expect(s.level).toBe('sharp');
    expect(s.progress).toBeGreaterThan(0);
    expect(s.progress).toBeLessThan(1);
  });

  test('최고점을 지나쳐 흐려지면 찍지 않는다 (최고점의 85% 아래)', () => {
    const s = autoCaptureState(series([100, 300, 480, 470, 300, 260, 250, 255, 250, 252, 251]));
    expect(s.ready).toBe(false);
    expect(s.level).toBe('close');
  });

  test('되돌아와 최고점 근처에서 멈추면 찍는다', () => {
    const s = autoCaptureState(series([100, 300, 480, 300, 250, 420, 450, 455, 450, 452, 449, 451]));
    expect(s.ready).toBe(true);
  });

  test('값이 크게 출렁이면(아직 돌리는 중) 유지로 보지 않는다', () => {
    const s = autoCaptureState(series([150, 420, 200, 410, 160, 400, 170, 420]));
    expect(s.ready).toBe(false);
  });

  test('너무 어둡거나 밝으면 찍지 않는다', () => {
    expect(autoCaptureState(series(Array(10).fill(450), 0.1)).level).toBe('dark');
    expect(autoCaptureState(series(Array(10).fill(450), 0.95)).level).toBe('bright');
    expect(autoCaptureState(series(Array(10).fill(450), 0.95)).ready).toBe(false);
  });

  test('선명도 막대: 최소 기준이 가운데쯤', () => {
    expect(autoCaptureState(series([AUTO_CAPTURE.SHARP_MIN])).meter).toBeCloseTo(0.5);
    expect(autoCaptureState(series([10_000])).meter).toBe(1);
  });
});

test('trimSamples: 20초보다 오래된 표본은 버린다', () => {
  const s = series([1, 2, 3], B, 0);
  expect(trimSamples(s, AUTO_CAPTURE.WINDOW_MS + 200)).toHaveLength(1);
  expect(trimSamples(s, 1000)).toBe(s);
});
