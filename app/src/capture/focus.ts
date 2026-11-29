// USB 현미경 초점 안내. 네이티브가 0.15초마다 보내는 선명도(라플라시안 분산)·밝기를 화면용 상태로 바꾼다.
// 찍는 건 사용자가 한다(자동 촬영은 11/22 실기기 테스트 후 뺐다: 초점이 맞자마자 찍혀 위치를 못 잡음).
//
// 선명도 값은 카메라·조명·두피마다 크게 달라서(팀 현미경: 가장 선명할 때 3000~5000) 숫자를 보여 주지 않는다.
//  - 값이 빨리 흔들리므로 지수 평균으로 부드럽게 만든다 (SMOOTH)
//  - "이번 촬영에서 본 가장 선명한 값" 대비 비율로 막대를 채운다
//  - 상태 문구는 한 번 바뀌면 조금 더 떨어져야 돌아간다 (깜빡임 방지)
//
// 11/23 2차 실기기: 같은 배율인데 두피 자리에 따라 '선명'과 '조절하세요'가 갈렸다.
// 선명도는 초점뿐 아니라 그 자리의 무늬(모발이 많은지, 맨 두피인지)에도 달라서,
// 앞 자리에서 본 높은 최고점과 비교하면 초점이 맞았는데도 '흐림'이 됐다. 그래서
//  - 최고점은 최근 4초만 본다 (자리를 옮기면 금방 그 자리 기준으로)
//  - 비율 기준을 낮춘다 (안내는 거들 뿐, 찍는 건 사용자가 판단)
//  - 팀 현미경에서 초점이 맞을 때 나오는 값(SHARP_ABS) 이상이면 최고점과 상관없이 '선명'

export type FrameSample = { t: number; sharpness: number; brightness: number };
export type FocusLevel = 'dark' | 'bright' | 'blurry' | 'close' | 'sharp';

export const FOCUS = {
  /** 지수 평균 가중치 (0.15초 표본 기준 약 0.5초에 따라감) */
  SMOOTH: 0.3,
  /** 이 값 아래는 최고점과 상관없이 '선명'으로 보지 않는다. 팀 현미경 실측(선명 3000~5000)의 절반쯤 */
  SHARP_FLOOR: 1500,
  /** 이 값 이상이면 최고점과 상관없이 '선명'. 팀 현미경 실측(선명 3000~5000)의 아래쪽 */
  SHARP_ABS: 3000,
  /** 최고점 대비 이 비율 이상이면 '선명해요' */
  SHARP_RATIO: 0.7,
  /** '선명해요'에서 이 비율 아래로 떨어져야 다시 '조금 더' (깜빡임 방지) */
  SHARP_EXIT_RATIO: 0.6,
  /** 최고점 대비 이 비율 이상이면 '조금만 더' */
  CLOSE_RATIO: 0.45,
  MIN_BRIGHTNESS: 0.15,
  MAX_BRIGHTNESS: 0.92,
  /** 최고점은 최근 이 시간 안에서만 본다 (자리를 옮기면 다시 맞추도록) */
  WINDOW_MS: 4000,
} as const;

export type FocusState = {
  level: FocusLevel;
  /** 선명도 막대 0~1: 이번 최고점 대비 지금 (최고점이 낮을 땐 SHARP_FLOOR 대비) */
  meter: number;
  /** 평균 낸 값들 (내부·디버그용) */
  smooth: number;
  peak: number;
  brightness: number;
};

export type FocusTracker = { samples: FrameSample[]; smooth: number; brightness: number; level: FocusLevel };

export function newFocusTracker(): FocusTracker {
  return { samples: [], smooth: 0, brightness: 0.5, level: 'blurry' };
}

/** 표본 하나를 넣고 새 상태를 돌려준다 (tracker는 그 자리에서 갱신) */
export function pushSample(tr: FocusTracker, s: FrameSample): FocusState {
  const F = FOCUS;
  const first = tr.samples.length === 0;
  tr.smooth = first ? s.sharpness : tr.smooth + F.SMOOTH * (s.sharpness - tr.smooth);
  tr.brightness = first ? s.brightness : tr.brightness + F.SMOOTH * (s.brightness - tr.brightness);
  tr.samples.push({ t: s.t, sharpness: tr.smooth, brightness: tr.brightness });
  const from = s.t - F.WINDOW_MS;
  while (tr.samples.length && tr.samples[0].t < from) tr.samples.shift();

  const peak = tr.samples.reduce((m, x) => Math.max(m, x.sharpness), 0);
  const v = tr.smooth;
  const base = Math.max(peak, F.SHARP_FLOOR);
  const meter = Math.max(0, Math.min(1, v / base));

  let level: FocusLevel;
  if (tr.brightness < F.MIN_BRIGHTNESS) level = 'dark';
  else if (tr.brightness > F.MAX_BRIGHTNESS) level = 'bright';
  else if (v >= F.SHARP_ABS || (v >= F.SHARP_FLOOR && v >= peak * (tr.level === 'sharp' ? F.SHARP_EXIT_RATIO : F.SHARP_RATIO))) level = 'sharp';
  else if (v >= F.SHARP_FLOOR * 0.5 && v >= peak * F.CLOSE_RATIO) level = 'close';
  else level = 'blurry';
  tr.level = level;
  return { level, meter, smooth: v, peak, brightness: tr.brightness };
}

export const FOCUS_TEXT: Record<FocusLevel, string> = {
  dark: '너무 어두워요. \n현미경 불빛이 켜졌는지 봐 주세요.',
  bright: '너무 밝아요. \n렌즈를 두피에 붙여 주세요.',
  blurry: '배율을 천천히 돌려 초점을 맞춰 주세요.',
  close: '배율을 조금만 더 돌려주세요.',
  sharp: '충분히 선명해요. \n촬영 버튼을 눌러 주세요',
};
