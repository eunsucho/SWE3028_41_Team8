import { router } from 'expo-router';

import { quickSpot, spotIndex } from '@/capture/spots';
import { PhotoStep } from '@/components/onboarding/PhotoStep';
import { goHome } from '@/state/firstCapture';

/** 온보딩: 찍어 둔 현미경 사진 올리기. 고른 사진도 촬영과 같은 두피 판정을 거친다 */
export default function Photo() {
  return (
    <PhotoStep step={1} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} onSkip={goHome}
      onPicked={(uri) => router.push({ pathname: '/capture/check', params: { uri, mode: 'quick', spot: String(spotIndex(quickSpot.get() ?? 'crown')) } })} />
  );
}
