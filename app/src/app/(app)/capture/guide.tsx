import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View, type ImageSourcePropType } from 'react-native';

import { PICK_MESSAGE, pickPhoto } from '@/capture/pickPhoto';
import { SPOT_ART } from '@/capture/spotArt';
import { SpotGrid } from '@/capture/SpotGuide';
import { MULTI_SPOT, SPOTS } from '@/capture/spots';
import { Button, NavBar, Pill, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { color, palette, radius, space } from '@/theme/tokens';

// Figma 촬영 가이드 v2 (K·G 화면): 한 장에 하나씩, 그림 + 짧은 말. 넘기면서 본다.
// 촬영은 USB 현미경으로만 한다 (2026-11-22). 3단계 그림 = 팀 현미경 사진 + 배율 조절 링(은색 홈 부분) 회전 화살표
// 처음 촬영할 때만 나온다 (capture/openCapture.ts). 다시 보기는 마이 탭.
// 1단계 자리 그림 = 상세 탭 '자리별 분석'과 같은 머리 일러스트 (Figma 19쪽 촬영 흐름 C0~C2, 11/29)
type Step = { img?: ImageSourcePropType; spots?: true; title: string; body: string; tags: string[] };
const SPOT_PAGE: Step = MULTI_SPOT
  ? {
    spots: true,
    title: '머리 다섯 곳을\n차례로 찍어요',
    body: `${SPOTS.map((s) => s.name).join(', ')} 순서로 찍어요. 정수리 한 곳만 찍는 간편 촬영도 있어요.`,
    tags: ['다섯 곳', '매번 같은 자리'],
  }
  : {
    img: SPOT_ART.crown,
    title: '양쪽 귀를 이은 선의\n한가운데',
    body: '양쪽 귀 꼭대기를 이은 선이 머리 위에서 만나는 곳이에요. 매번 여기를 찍어요.',
    tags: ['정수리', '같은 자리'],
  };

const GUIDE: Step[] = [
  SPOT_PAGE,
  {
    img: require('../../../../assets/guide/part.png'),
    title: '가르마를 타서\n 두피가 잘 보이게 준비해주세요',
    body: '손가락으로 머리카락을 양옆으로 갈라 머리카락이 렌즈를 가리지 않도록 해주세요.',
    tags: ['가르마'],
  },
  {
    img: require('../../../../assets/guide/usb-focus.png'),
    title: '두피에 현미경을 밀착시키고\n선명해질 때까지 배율을 조절해요',
    body: '현미경을 두피에 대고 화면이 선명해질 때까지 배율을 조정해주세요',
    tags: ['밀착', '배율 조절'],
  },
  {
    img: require('../../../../assets/guide/hold.png'),
    title: '또렷할 때\n촬영 버튼을 눌러요',
    body: '흔들리지 않게 잡고 촬영 버튼을 눌러주세요.',
    tags: ['흔들림 없이'],
  },
];

export default function Guide() {
  const [i, setI] = useState(0);
  useEffect(() => {
    backend.track('capture_guide');
  }, []);

  const start = () => router.replace('/capture/camera');
  const [pickError, setPickError] = useState<string | null>(null);
  async function upload() {
    setPickError(null);
    const r = await pickPhoto();
    if (r.kind === 'picked') router.replace({ pathname: '/capture/tags', params: { uri: r.uri } });
    else if (r.kind === 'denied' || r.kind === 'error') setPickError(PICK_MESSAGE[r.kind]);
  }
  const { width } = useWindowDimensions();
  const step = GUIDE[i];
  const last = i === GUIDE.length - 1;

  return (
    <Screen
      header={<NavBar leading={i === 0 ? 'close' : 'back'} onLeading={() => (i === 0 ? router.back() : setI(i - 1))}
        trailing={!last ? (
          <Pressable onPress={start} hitSlop={10} accessibilityRole="button"><Text variant="label" color={color.text.secondary}>건너뛰기</Text></Pressable>
        ) : undefined} />}
      footer={
        <>
          {pickError && <Text variant="caption" color={color.text.danger}>{pickError}</Text>}
          <Button label={last ? '촬영 시작' : '다음'} icon={last ? 'camera' : undefined} onPress={() => (last ? start() : setI(i + 1))} />
          <Button variant="ghost" label="찍어 둔 사진 올리기" icon="image" onPress={upload} />
        </>
      }>
      {step.spots ? (
        <View style={s.spots}><SpotGrid width={width - space.lg * 2} mark="number" /></View>
      ) : (
        <Image source={step.img} style={s.img} resizeMode="cover" accessibilityIgnoresInvertColors />
      )}
      <View style={s.dots}>
        {GUIDE.map((_, n) => <View key={n} style={[s.dot, n === i && s.dotOn]} />)}
      </View>
      <Text variant="title1">{step.title}</Text>
      <Text>{step.body}</Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {step.tags.map((t) => <Pill key={t} label={t} size="md" />)}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  img: { width: '100%', aspectRatio: 1, borderRadius: radius.xl, backgroundColor: color.bg.muted },
  spots: { paddingVertical: space.md },
  dots: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.border.default },
  dotOn: { width: 22, backgroundColor: palette.ink },
});
