import { router } from 'expo-router';

import { backend } from '@/data';

/**
 * 모든 "찍기" 버튼의 입구 (ADR 0011). 해보기 기간이면 저장할 때 자동으로 그 해보기에 들어간다.
 * 촬영 화면에 들어오면 간편(정수리 1곳)·정밀(다섯 곳, 언제든 멈춤)을 고른다 (capture/camera.tsx, Figma 19쪽 C0).
 * 처음(기록 0개): 촬영 가이드 → 현미경. 첫 결과 뒤에 유형별 고민을 묻는다 (첫 체험 v3, ADR 0013).
 * 그 뒤로는 바로 현미경. 가이드 다시 보기는 마이 > 촬영 자리 다시 보기.
 */
export async function openCapture() {
  const hasRecord = await backend.listObservations(1).then((l) => l.length > 0).catch(() => false);
  router.push(hasRecord ? '/capture/camera' : '/capture/guide');
}
