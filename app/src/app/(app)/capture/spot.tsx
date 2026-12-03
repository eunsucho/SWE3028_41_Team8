import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { MyDoppel } from '@/capture/MyDoppel';
import { SpotGrid, SpotStage, SpotStrip } from '@/capture/SpotGuide';
import { SPOTS, spotShots, withObject } from '@/capture/spots';
import { Stage, TextButton, Title, TopBar } from '@/components/onboarding/kit';
import { Button, Text } from '@/components/ui';
import { palette } from '@/theme/tokens';

/**
 * 정밀 촬영(다섯 곳): 한 자리를 찍을 때마다 나오는 화면 (12/4 두플갱어 톤).
 * 위에 다섯 자리 줄(찍은 자리 ✓ · 지금 찍을 자리 · 남은 자리), 가운데 다음 자리 머리에 현미경이 닿는다.
 * 다 찍으면 다섯 자리 그림 + 분석하기. 분석·저장은 아직 정수리 사진 한 장만 (capture/spots.ts).
 */
export default function SpotDone() {
  const params = useLocalSearchParams<{ done: string }>();
  const done = Math.max(1, Math.min(SPOTS.length, Number(params.done) || 1));

  const shoot = (spot: number) => router.replace({ pathname: '/capture/camera', params: { spot: String(spot), mode: 'full' } });
  // 분석·저장은 아직 첫 자리 사진 한 장만 (spots.ts)
  const finish = () => router.replace({ pathname: '/capture/tags', params: { uri: spotShots.list()[0] } });

  if (done >= SPOTS.length) {
    return (
      <Stage top={<TopBar onBack={null} />} footer={<Button label="분석하기" onPress={finish} />}>
        <Title sub="이제 두피 상태를 살펴볼게요.">다섯 곳 다 찍었어요</Title>
        <SpotGrid />
        <View style={s.char}><MyDoppel width={170} expr="joy" /></View>
      </Stage>
    );
  }

  const prev = SPOTS[done - 1];
  const next = SPOTS[done];
  return (
    <Stage top={<TopBar onBack={null} />} footer={
      <>
        <Button label={`${next.name} 찍기`} icon="camera" onPress={() => shoot(done)} />
        <View style={s.more}>
          <TextButton label={`${prev.name} 다시 찍기`} onPress={() => shoot(done - 1)} />
          <TextButton label="여기까지만 분석하기" onPress={finish} />
        </View>
      </>
    }>
      <SpotStrip current={done} />
      <Title>{`이번엔 ${withObject(next.name)} 찍어요`}</Title>
      <Text variant="body" style={s.guide}>{next.guide}</Text>
      <SpotStage key={next.key} spot={next.key} from={prev.key} />
    </Stage>
  );
}

const s = StyleSheet.create({
  guide: { marginTop: -18, marginBottom: 20, color: palette.ink, textAlign: 'center' },
  char: { flex: 1, minHeight: 160, alignItems: 'center', justifyContent: 'flex-end' },
  more: { flexDirection: 'row', justifyContent: 'center' },
});
