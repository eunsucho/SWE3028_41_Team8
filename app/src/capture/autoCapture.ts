// USB 현미경 자동 촬영 판단. 네이티브가 0.15초마다 보내는 선명도(라플라시안 분산)·밝기로 정한다.
//
// "얼마면 선명하다"는 카메라·조명마다 달라서 절대값 하나로 정하지 않는다. 세 조건을 함께 본다:
//  1) 최소 선명도: 확실히 흐린 화면은 제외 (SHARP_MIN)
//  2) 이번 촬영에서 본 가장 선명한 값에 가까움: 은색 링을 돌리며 지나간 최고점 근처 (NEAR_PEAK)
//  3) 그 상태가 STABLE_MS 동안 유지: 링 돌리기와 손을 멈췄다는 뜻 (값이 크게 흔들리지 않음)
// 기준값은 팀 현미경으로 찍은 선명한 640×480 사진 한 장에서 잡았다(선명 480, 살짝 흐림 213, 흐림 56). 실제 기기로 다시 맞춘다.

export type FrameSample = { t: number; sharpness: number; brightness: number };

export const AUTO_CAPTURE = {
  SHARP_MIN: 150,
  NEAR_PEAK: 0.85,
  STABLE_MS: 800,
  /** 유지 구간 안에서 최고/최저 선명도 비율이 이보다 크면 아직 움직이는 중 */
  MAX_SWING: 1.3,
  MIN_BRIGHTNESS: 0.15,
  MAX_BRIGHTNESS: 0.92,
  /** 이보다 오래된 표본은 버린다 (최고점도 이 안에서만 본다) */
  WINDOW_MS: 20000,
} as const;

export type FocusLevel = 'dark' | 'bright' | 'blurry' | 'close' | 'sharp';

export type AutoState = {
  /** 지금 찍어도 되나 */
  ready: boolean;
  /** 조건을 만족한 채 유지된 정도 0~1 (화면의 진행 표시) */
  progress: number;
  /** 지금 화면 상태 (안내 문구용) */
  level: FocusLevel;
  /** 선명도 막대 0~1 (SHARP_MIN이 0.5 근처) */
  meter: number;
};

const IDLE: AutoState = { ready: false, progress: 0, level: 'blurry', meter: 0 };

/** 최근 표본만 남긴다 */
export function trimSamples(samples: FrameSample[], now: number): FrameSample[] {
  const from = now - AUTO_CAPTURE.WINDOW_MS;
  let i = 0;
  while (i < samples.length && samples[i].t < from) i++;
  return i ? samples.slice(i) : samples;
}

export function autoCaptureState(samples: FrameSample[]): AutoState {
  const last = samples[samples.length - 1];
  if (!last) return IDLE;
  const A = AUTO_CAPTURE;
  const meter = Math.min(1, last.sharpness / (A.SHARP_MIN * 2));
  if (last.brightness < A.MIN_BRIGHTNESS) return { ready: false, progress: 0, level: 'dark', meter };
  if (last.brightness > A.MAX_BRIGHTNESS) return { ready: false, progress: 0, level: 'bright', meter };

  const peak = samples.reduce((m, s) => Math.max(m, s.sharpness), 0);
  const good = (s: FrameSample) =>
    s.sharpness >= A.SHARP_MIN && s.sharpness >= peak * A.NEAR_PEAK
    && s.brightness >= A.MIN_BRIGHTNESS && s.brightness <= A.MAX_BRIGHTNESS;

  if (!good(last)) {
    const level: FocusLevel = last.sharpness >= A.SHARP_MIN * 0.6 ? 'close' : 'blurry';
    return { ready: false, progress: 0, level, meter };
  }

  // 마지막 표본부터 거꾸로, 조건을 계속 만족한 구간
  let start = samples.length - 1;
  let lo = last.sharpness;
  let hi = last.sharpness;
  while (start > 0 && good(samples[start - 1])) {
    const v = samples[start - 1].sharpness;
    if (Math.max(hi, v) / Math.min(lo, v) > A.MAX_SWING) break;
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
    start--;
  }
  const span = last.t - samples[start].t;
  const progress = Math.min(1, span / A.STABLE_MS);
  return { ready: span >= A.STABLE_MS, progress, level: 'sharp', meter };
}

export const FOCUS_TEXT: Record<FocusLevel, string> = {
  dark: '너무 어두워요. 현미경 불빛이 켜졌는지 봐 주세요',
  bright: '너무 밝아요. 렌즈를 두피에 붙여 주세요',
  blurry: '은색 링을 천천히 돌려 초점을 맞춰요',
  close: '조금만 더 돌려 보세요',
  sharp: '선명해요. 그대로 멈춰 주세요',
};
