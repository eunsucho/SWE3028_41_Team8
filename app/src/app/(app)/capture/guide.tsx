import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { PICK_MESSAGE, pickPhoto } from '@/capture/pickPhoto';
import { usbCameraSupported } from '@/capture/usbCamera';
import { Button, NavBar, Pill, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { color, palette, radius, space } from '@/theme/tokens';

// Figma 촬영 가이드 v2 (K·G 화면): 한 장에 하나씩, 그림 + 짧은 말. 넘기면서 본다.
const STEPS = [
  {
    img: require('../../../../assets/guide/spot.png'),
    title: '양쪽 귀를 이은 선의\n한가운데',
    body: '양쪽 귀 꼭대기에서 머리 위로 선을 그었을 때 만나는 곳이에요. 매번 이 자리를 찍어요.',
    tags: ['정수리', '같은 자리'],
  },
  {
    img: require('../../../../assets/guide/part.png'),
    title: '가르마를 타서\n두피를 드러내요',
    body: '손가락으로 머리카락을 양옆으로 갈라요. 머리카락이 렌즈를 가리면 두피가 잘 안 보여요.',
    tags: ['가르마'],
  },
  {
    img: require('../../../../assets/guide/lens.png'),
    title: '렌즈를 두피에\n살짝 붙여요',
    body: '렌즈가 떠 있으면 흐리게 찍혀요. 두피에 닿게 대고, 흔들리지 않게 잡아요.',
    tags: ['밀착'],
  },
  {
    img: require('../../../../assets/guide/hold.png'),
    title: '털이 또렷해지면\n버튼을 눌러요',
    body: '감은 지 비슷한 시간에 찍어야 비교가 정확해요. 흐리거나 어두우면 다시 찍어 달라고 알려드려요.',
    tags: ['같은 조건'],
  },
];

// USB 현미경을 쓰는 앱(안드로이드 개발·APK 빌드)은 3·4단계를 현미경 기준으로 바꾼다
const USB_STEPS = [
  STEPS[0],
  STEPS[1],
  {
    img: require('../../../../assets/guide/usb-focus.png'),
    title: '은색 링을 돌려\n초점을 맞춰요',
    body: '현미경 끝을 두피에 대고, 몸통의 은색 링을 천천히 돌려요. 털과 모공이 가장 또렷해지는 지점이 있어요. 촬영 화면의 선명도 막대가 가장 길 때예요.',
    tags: ['밀착', '은색 링'],
  },
  {
    img: require('../../../../assets/guide/hold.png'),
    title: '선명할 때 멈추면\n자동으로 찍혀요',
    body: '또렷해진 상태로 1초쯤 가만히 있으면 알아서 찍어요. 셔터를 직접 눌러도 돼요. 감은 지 비슷한 시간에 찍어야 비교가 정확해요.',
    tags: ['자동 촬영', '같은 조건'],
  },
];
const GUIDE = usbCameraSupported ? USB_STEPS : STEPS;

export default function Guide() {
  const params = useLocalSearchParams<{ experimentId?: string; baseline?: string }>();
  const baseline = params.baseline === '1';
  const [i, setI] = useState(0);
  useEffect(() => {
    backend.track('capture_guide', { experiment: Boolean(params.experimentId), baseline });
  }, [params.experimentId, baseline]);

  const start = () => router.replace({ pathname: '/capture/camera', params });
  const [pickError, setPickError] = useState<string | null>(null);
  async function upload() {
    setPickError(null);
    const r = await pickPhoto();
    if (r.kind === 'picked') router.replace({ pathname: '/capture/tags', params: { ...params, uri: r.uri } });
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
      {baseline && i === 0 && (
        <View style={s.baseline}>
          <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }}>해보기 시작 전 기준 사진</Text>
          <Text variant="caption" color={color.text.secondary}>오늘 같은 자리를 두 번 찍어 주세요. 두 장의 차이만큼은 흔들림으로 보고, 그보다 큰 변화만 알려드려요.</Text>
        </View>
      )}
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
  baseline: { backgroundColor: palette.lavender, borderRadius: radius.md, padding: space.md, gap: 4 },
});
