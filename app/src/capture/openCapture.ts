import { router } from 'expo-router';

import { backend } from '@/data';

/**
 * 모든 "찍기" 버튼의 입구 (ADR 0011). 촬영 모드는 없다:
 * 해보기 기간이면 저장할 때 자동으로 그 해보기에 들어가고, 자리는 항상 다섯 곳(언제든 멈춤).
 * 처음(기록 0개): 고민을 아직 안 골랐으면 고민 고르기(첫 체험, ADR 0013) → 촬영 가이드 → 현미경.
 * 그 뒤로는 바로 현미경. 가이드 다시 보기는 마이 > 촬영 자리 다시 보기.
 */
export async function openCapture() {
  const hasRecord = await backend.listObservations(1).then((l) => l.length > 0).catch(() => false);
  if (hasRecord) return router.push('/capture/camera');
  const profile = await backend.getProfile().catch(() => null);
  router.push(profile?.concerns?.length ? '/capture/guide' : '/onboarding/concern');
}
