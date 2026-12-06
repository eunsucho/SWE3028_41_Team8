import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { mainSpot } from '@/capture/mainSpot';
import { Head } from '@/capture/SpotGuide';
import { quickSpot, SPOTS, spotIndex, type SpotKey } from '@/capture/spots';
import { GUTTER, Stage, Title, TopBar, useStageWidth } from '@/components/onboarding/kit';
import { Button, Text } from '@/components/ui';
import { backend } from '@/data';
import { soft } from '@/theme/tokens';

const ORDER: SpotKey[] = ['front', 'crown', 'back', 'left', 'right'];

/**
 * 간편 촬영 자리 고르기 (12/7 UT 뒤). 정수리 고정 대신 가장 신경 쓰이는 곳 한 곳을 고르고, 다음부터 그 자리를 찍어 비교한다.
 * then=connect|photo: 첫 촬영(온보딩)에서 다음 화면. 없으면 바로 촬영.
 */
export default function Where() {
  const { then, step } = useLocalSearchParams<{ then?: string; step?: string }>();
  const [spot, setSpot] = useState<SpotKey | null>(null);
  useEffect(() => { mainSpot().then((k) => setSpot((cur) => cur ?? k)); }, []);
  const size = Math.floor((useStageWidth() - GUTTER * 2 - 24) / 3);

  function next() {
    if (!spot) return;
    quickSpot.set(spot);
    backend.track('quick_spot_pick', { spot });
    if (then === 'connect') return router.push('/onboarding/connect');
    if (then === 'photo') return router.push('/onboarding/photo');
    router.replace({ pathname: '/capture/camera', params: { mode: 'quick', spot: String(spotIndex(spot)) } });
  }

  return (
    <Stage top={<TopBar step={step ? Number(step) : undefined} />} footer={<Button label="다음" disabled={!spot} onPress={next} />}>
      <Title sub={'고른 곳을 매번 찍어서\n지난번과 비교해요.'}>어디가 가장 신경 쓰이나요?</Title>
      <View style={s.grid} accessibilityRole="radiogroup">
        {ORDER.map((k) => {
          const on = k === spot;
          const name = SPOTS[spotIndex(k)].name;
          return (
            <Pressable key={k} onPress={() => setSpot(k)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={name}
              style={[s.tile, { width: size + 12 }, on && { borderColor: soft.violet }]}>
              <Head spot={k} size={size} radius={18} />
              <Text variant="bodyStrong" style={{ textAlign: 'center', paddingTop: 8, paddingBottom: 4 }}>{name}</Text>
            </Pressable>
          );
        })}
      </View>
    </Stage>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, paddingHorizontal: GUTTER - 6, paddingTop: 8 },
  tile: { padding: 4, borderRadius: 24, borderWidth: 2, borderColor: '#FFFFFF', backgroundColor: '#FFFFFF', boxShadow: soft.shadow },
});
