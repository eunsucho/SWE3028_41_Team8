import { router } from 'expo-router';

import { hasDoneRecord } from '@/state/firstCapture';

/**
 * 모든 "찍기" 버튼의 입구 (ADR 0011). 해보기 기간이면 저장할 때 자동으로 그 해보기에 들어간다.
 * 촬영 화면에 들어오면 간편(정수리 1곳)·정밀(다섯 곳, 언제든 멈춤)을 고른다 (capture/camera.tsx, Figma 19쪽 C0).
 * 처음(끝난 기록 0개): 현미경이 있나요 → 연결 → 찍는 법 → 정수리 한 장 (Figma 26번 5~8). 첫 결과 뒤에 유형별 고민을 묻는다 (ADR 0013).
 * 그 뒤로는 바로 현미경.
 */
export async function openCapture() {
  router.push((await hasDoneRecord()) ? '/capture/camera' : '/onboarding/device');
}
