// 여러 자리 촬영 (브랜치 feature/multi-spot, 화면 먼저). Figma 13쪽 K01~K07 "고민별 촬영 자리", ADR 0010 "부위별 1장".
// 지금은 고민과 상관없이 모두 같은 다섯 곳.
// 찍는 동안은 메모리에만 있다가 '결과 보기'를 누르면 자리마다 기록 하나(observations.site)로 저장·분석한다. 종합 판정은 domain/spots.

/** 꺼 두려면 EXPO_PUBLIC_MULTI_SPOT=0 (그러면 예전처럼 정수리 한 장) */
export const MULTI_SPOT = process.env.EXPO_PUBLIC_MULTI_SPOT !== '0';

export type SpotKey = 'crown' | 'front' | 'left' | 'right' | 'back';

/** hint = 촬영 화면 위 짧은 안내, guide = 자리 안내 화면(capture/spot.tsx) 설명 문장 */
export const SPOTS: { key: SpotKey; name: string; hint: string; guide: string }[] = [
  { key: 'crown', name: '정수리', hint: '양쪽 귀를 이은 선의 가운데', guide: '양쪽 귀 꼭대기를 이은 선의 한가운데에\n현미경을 대 주세요.' },
  { key: 'front', name: '앞머리', hint: '이마 바로 위, 머리카락이 시작되는 곳', guide: '이마 바로 위, 머리카락이 시작되는 곳에\n현미경을 대 주세요.' },
  { key: 'left', name: '왼쪽', hint: '귀 위로 손가락 두 마디', guide: '왼쪽 귀 위로 손가락 두 마디만큼 올라간 곳에\n현미경을 대 주세요.' },
  { key: 'right', name: '오른쪽', hint: '귀 위로 손가락 두 마디', guide: '오른쪽 귀 위로 손가락 두 마디만큼 올라간 곳에\n현미경을 대 주세요.' },
  { key: 'back', name: '뒤통수', hint: '목덜미 위, 머리가 시작하는 곳', guide: '목덜미 위, 머리카락이 시작되는 곳에\n현미경을 대 주세요.' },
];

/** 간편 촬영 자리 (12/7 UT 뒤): 정수리 고정 대신 고민 부위 한 곳. 처음 고른 곳을 계속 찍어야 비교된다.
 *  이번에 고른 자리는 여기에, 다음에는 마지막 간편 촬영 기록의 자리를 쓴다 (capture/mainSpot) */
let pickedSpot: SpotKey | null = null;
export const quickSpot = {
  get: () => pickedSpot,
  set: (k: SpotKey) => {
    pickedSpot = k;
  },
};
export const spotIndex = (k: SpotKey) => Math.max(0, SPOTS.findIndex((s) => s.key === k));

/** 촬영 방법 (촬영 흐름 C0, Figma 19쪽 380:73). quick = 고민 부위 한 곳, full = 다섯 곳 */
export type CaptureMode = 'quick' | 'full';
export const isCaptureMode = (v: unknown): v is CaptureMode => v === 'quick' || v === 'full';

/** "앞머리" → "앞머리를", "왼쪽" → "왼쪽을" (받침 따라 을/를) */
export function withObject(word: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const batchim = code >= 0 && code <= 11171 && code % 28 !== 0;
  return `${word}${batchim ? '을' : '를'}`;
}

const COUNT_WORD = ['', '한', '두', '세', '네', '다섯'];
/** 1 → "한 곳" */
export const placesWord = (n: number) => `${COUNT_WORD[n] ?? n} 곳`;

/** 이번 촬영에서 자리별로 찍은 사진 (순서 = SPOTS 순서) */
let shots: string[] = [];
export const spotShots = {
  list: () => shots,
  reset: () => {
    shots = [];
  },
  /** index 자리 사진을 넣는다 (다시 찍으면 바꾼다). 뒤 자리 사진은 버린다 */
  set: (index: number, uri: string) => {
    shots = [...shots.slice(0, index), uri];
  },
};
