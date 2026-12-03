import { router } from 'expo-router';

import { ConnectStep } from '@/components/onboarding/ConnectStep';

/** 온보딩: 현미경 꽂기와 카메라 권한. 끝나면 찍는 법으로 */
export default function Connect() {
  return (
    <ConnectStep step={1} cta="다음" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      onReady={() => router.push('/capture/guide')} onPhoto={() => router.push('/onboarding/photo')} />
  );
}
