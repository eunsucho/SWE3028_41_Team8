import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { backend } from '@/data';

/** 분석이 끝난 기록이 하나라도 있나. 읽지 못하면 있는 것으로 본다 (쓰던 사람을 첫 촬영 안내로 보내지 않게) */
export const hasDoneRecord = () => backend.listObservations(10).then((l) => l.some((o) => o.status === 'done' && o.result), () => true);

/** 첫 촬영 흐름인가 (진행 표시·질문 수가 달라진다). 아직 모르면 null */
export function useFirstCapture(): boolean | null {
  const [first, setFirst] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    hasDoneRecord().then((has) => alive && setFirst(!has));
    return () => { alive = false; };
  }, []);
  return first;
}

/** 첫 체험을 마치고 홈으로. 지나온 화면을 치워서 뒤로 가기로 온보딩에 돌아가지 않게 한다 */
export function goHome() {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}
