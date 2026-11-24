import { router } from 'expo-router';

import { backend } from '@/data';

/**
 * 모든 "찍기" 버튼의 입구 (ADR 0011). 촬영 모드는 없다:
 * 해보기 기간이면 저장할 때 자동으로 그 해보기에 들어가고, 자리는 항상 다섯 곳(언제든 멈춤).
 * 촬영 가이드는 기록이 하나도 없을 때(처음)만 보여 준다. 다시 보려면 마이 > 촬영 자리 다시 보기.
 */
export async function openCapture() {
  const hasRecord = await backend.listObservations(1).then((l) => l.length > 0).catch(() => false);
  router.push(hasRecord ? '/capture/camera' : '/capture/guide');
}
