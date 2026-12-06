import { router } from 'expo-router';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { usbCameraSupported } from '@/capture/usbCamera';
import { Gradient, GUTTER, PickList, Stage, Title, TopBar } from '@/components/onboarding/kit';
import { Button } from '@/components/ui';
import { backend } from '@/data';
import { goHome } from '@/state/firstCapture';

type Choice = 'have' | 'photo' | 'none';

/** 온보딩: USB 현미경이 있나 (Figma 26번 5). 있으면 자리 고르기 → 연결 → 찍는 법, 사진이 있으면 자리 고르기 → 올리기, 없으면 홈 */
export default function Device() {
  const [choice, setChoice] = useState<Choice>(usbCameraSupported ? 'have' : 'photo');

  function next() {
    backend.track('onboarding_device', { choice });
    if (choice === 'none') return goHome();
    // 먼저 찍을 자리(가장 신경 쓰이는 곳)를 고른다
    router.push({ pathname: '/capture/where', params: { then: choice === 'have' && usbCameraSupported ? 'connect' : 'photo', step: '1' } });
  }

  return (
    <Stage top={<TopBar step={1} />} footer={<Button label="다음" onPress={next} />}>
      <Title sub="분석에는 크게 확대한 두피 사진이 필요해요.">USB 두피 현미경이 있나요?</Title>
      <View style={s.scene}>
        <Gradient colors={['#E3DCFD', '#D6CCFB']} />
        <Image source={require('../../../../assets/onboarding/scope.png')} style={s.scope} resizeMode="contain" accessibilityLabel="USB 두피 현미경" />
      </View>
      <PickList<Choice> value={choice} onChange={setChoice} rows={[
        { key: 'have', label: '있어요', sub: usbCameraSupported ? '폰에 꽂고 바로 찍어요' : '안드로이드 앱에서 꽂고 찍을 수 있어요' },
        { key: 'photo', label: '찍어 둔 사진이 있어요', sub: '앨범에서 두피 사진을 골라요' },
        { key: 'none', label: '지금은 없어요', sub: '먼저 앱을 둘러봐요' },
      ]} />
    </Stage>
  );
}

const s = StyleSheet.create({
  scene: { height: 230, marginHorizontal: GUTTER, marginBottom: 20, borderRadius: 34, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  scope: { width: 62, height: 266, transform: [{ rotate: '-58deg' }] },
});
