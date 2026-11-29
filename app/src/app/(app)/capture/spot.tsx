import { router, useLocalSearchParams } from 'expo-router';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { SPOT_ART } from '@/capture/spotArt';
import { SpotGrid, SpotStrip } from '@/capture/SpotGuide';
import { SPOTS, spotShots, withObject } from '@/capture/spots';
import { Button, Screen, Text } from '@/components/ui';
import { color, palette, space } from '@/theme/tokens';

/**
 * 정밀 촬영(다섯 곳): 한 자리를 찍을 때마다 나오는 화면. Figma 19쪽 C1 380:138 · C2 380:186.
 * 위에 다섯 자리 줄(찍은 자리 ✓ · 지금 찍을 자리 분홍 · 남은 자리 흐리게), 가운데 다음 자리 머리 그림.
 * 다 찍으면 다섯 자리 그림 + 분석하기. 분석·저장은 아직 정수리 사진 한 장만 (capture/spots.ts).
 */
export default function SpotDone() {
  const params = useLocalSearchParams<{ done: string }>();
  const done = Math.max(1, Math.min(SPOTS.length, Number(params.done) || 1));
  const { width } = useWindowDimensions();
  const contentW = width - space.lg * 2;
  const finished = done >= SPOTS.length;

  const shoot = (spot: number) => router.replace({ pathname: '/capture/camera', params: { spot: String(spot), mode: 'full' } });
  // 분석·저장은 아직 첫 자리 사진 한 장만 (spots.ts)
  const finish = () => router.replace({ pathname: '/capture/tags', params: { uri: spotShots.list()[0] } });

  if (finished) {
    return (
      <Screen footer={<Button label="분석하기" onPress={finish} />}>
        <View style={{ height: space.xxl }} />
        <SpotGrid width={contentW} mark="check" />
        <View style={{ height: space.lg }} />
        <View style={{ gap: 4 }}>
          <Text variant="title1">다섯 곳 다 찍었어요</Text>
          <Text>이제 자리마다 두피 상태를 살펴볼게요.</Text>
        </View>
      </Screen>
    );
  }

  const prev = SPOTS[done - 1];
  const next = SPOTS[done];
  return (
    <Screen footer={
      <>
        <View style={{ flexDirection: 'row', gap: space.xs }}>
          <Button variant="secondary" label={`${prev.name} 다시 찍기`} onPress={() => shoot(done - 1)} style={st.retake} />
          <Button label={`${next.name} 찍기`} onPress={() => shoot(done)} style={{ flex: 1 }} />
        </View>
        <Pressable onPress={finish} hitSlop={8} accessibilityRole="button" style={{ alignSelf: 'center', paddingVertical: space.xxs }}>
          <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }}>여기까지만 찍고 분석하기</Text>
        </Pressable>
      </>
    }>
      <View style={{ height: space.sm }} />
      <SpotStrip current={done} width={contentW} />
      <View style={st.hero}>
        <Image source={SPOT_ART[next.key]} style={st.heroImg} resizeMode="cover" accessibilityIgnoresInvertColors
          accessibilityLabel={`${next.name} 자리 그림`} />
        <View style={st.badge}>
          <Text variant="micro" color="#FFFFFF" style={{ fontWeight: '700', fontSize: 12 }}>{`${done + 1} / ${SPOTS.length}  ${next.name}`}</Text>
        </View>
      </View>
      <View style={{ gap: 4 }}>
        <Text variant="title1">{`이번엔 ${withObject(next.name)} 찍어요`}</Text>
        <Text>{next.guide}</Text>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { width: '100%', aspectRatio: 320 / 300, borderRadius: 24, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  heroImg: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  badge: { position: 'absolute', left: 12, top: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: palette.ink },
  retake: { flex: 1, backgroundColor: color.bg.subtle, borderWidth: 0 },
});
