import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { PICK_MESSAGE, pickPhoto } from '@/capture/pickPhoto';
import { MULTI_SPOT, SPOTS } from '@/capture/spots';
import { Button, NavBar, Pill, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { color, palette, radius } from '@/theme/tokens';

// Figma 촬영 가이드 v2 (K·G 화면): 한 장에 하나씩, 그림 + 짧은 말. 넘기면서 본다.
// 촬영은 USB 현미경으로만 한다 (2026-11-22). 3단계 그림 = 팀 현미경 사진 + 배율 조절 링(은색 홈 부분) 회전 화살표
// 처음 촬영할 때만 나온다 (capture/openCapture.ts). 다시 보기는 마이 탭.
const SPOT_PAGE = MULTI_SPOT
  ? {
    img: require('../../../../assets/guide/spot.png'),
    title: '머리 다섯 곳을\n차례로 찍어요',
    body: `${SPOTS.map((s) => s.name).join('·')} 순서예요. 촬영 화면에서 자리마다 위치를 알려 드려요. 몇 곳만 찍고 멈춰도 돼요.`,
    tags: ['다섯 곳', '매번 같은 자리'],
  }
  : {
    img: require('../../../../assets/guide/spot.png'),
    title: '양쪽 귀를 이은 선의\n한가운데',
    body: '양쪽 귀 꼭대기에서 머리 위로 선을 그었을 때 만나는 곳이에요. 매번 이 자리를 찍어요.',
    tags: ['정수리', '같은 자리'],
  };

const GUIDE = [
  SPOT_PAGE,
  {
    img: require('../../../../assets/guide/part.png'),
    title: '가르마를 타서\n두피를 드러내요',
    body: '손가락으로 머리카락을 양옆으로 갈라요. 머리카락이 렌즈를 가리면 두피가 잘 안 보여요.',
    tags: ['가르마'],
  },
  {
    img: require('../../../../assets/guide/usb-focus.png'),
    title: '두피에 대고\n배율을 조절해요',
    body: '현미경 끝을 두피에 대고 배율을 천천히 돌려요. 털과 모공이 또렷해지면 멈춰요. 촬영 화면에 "선명해요"가 보이면 맞은 거예요.',
    tags: ['밀착', '배율 조절'],
  },
  {
    img: require('../../../../assets/guide/hold.png'),
    title: '또렷할 때\n촬영 버튼을 눌러요',
    body: '흔들리지 않게 잡고 화면의 촬영 버튼을 눌러요. 감은 지 비슷한 시간에 찍어야 비교가 정확해요.',
    tags: ['같은 조건'],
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
      <Image source={step.img} style={s.img} resizeMode="cover" accessibilityIgnoresInvertColors />
      <View style={s.dots}>
        {GUIDE.map((_, n) => <View key={n} style={[s.dot, n === i && s.dotOn]} />)}
      </View>
      <Text variant="title1">{step.title}</Text>
      <Text color={color.text.secondary}>{step.body}</Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {step.tags.map((t) => <Pill key={t} label={t} size="md" />)}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  img: { width: '100%', aspectRatio: 1, borderRadius: radius.xl, backgroundColor: color.bg.muted },
  dots: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.border.default },
  dotOn: { width: 22, backgroundColor: palette.ink },
});
