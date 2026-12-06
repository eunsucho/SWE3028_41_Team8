import { router } from 'expo-router';
import { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Doppel, doppelHeight } from '@/components/Doppel';
import { GUTTER, Room, Stage, Title, TopBar } from '@/components/onboarding/kit';
import { Button, Text } from '@/components/ui';
import { quickSpot, SPOTS, spotIndex, withObject } from '@/capture/spots';
import { backend } from '@/data';
import { soft, space } from '@/theme/tokens';

const steps = (spot: (typeof SPOTS)[number]) => [
  [`${withObject(spot.name)} 찾아요`, spot.hint],
  ['가르마를 타요', '렌즈를 가리지 않게'],
  ['붙이고 배율을 돌려요', '화면이 선명해질 때까지'],
];
const ROOM_H = 278;
const FLOOR = 54;
const BODY = 196;
const SCOPE_H = 122;
const SPARK = [[-1, 40], [-1, 64], [1, 40], [1, 64]].map(([s, a]) => {
  const [x, y] = [Math.sin((a * Math.PI) / 180) * s, -Math.cos((a * Math.PI) / 180)];
  return `M${60 + x * 32} ${60 + y * 32} L${60 + x * 44} ${60 + y * 44}`;
});

/** 찍는 법 (Figma 26번 7). 첫 촬영 때만 나오고, 첫 촬영은 앞에서 고른 자리 한 장 (capture/where) */
export default function Guide() {
  useEffect(() => { backend.track('capture_guide'); }, []);
  const index = spotIndex(quickSpot.get() ?? 'crown');
  const spot = SPOTS[index];
  const crown = FLOOR * 0.42 + doppelHeight(BODY); // 정수리 높이 (방 바닥에서)
  return (
    <Stage top={<TopBar step={1} />} footer={<Button label="촬영 시작" onPress={() => router.push({ pathname: '/capture/camera', params: { mode: 'quick', spot: String(index) } })} />}>
      <Title>{`${spot.name} 한 장만 찍으면 돼요`}</Title>
      <Room height={ROOM_H} floor={FLOOR} style={{ marginHorizontal: GUTTER }} char={<Doppel width={BODY} blank expr="up" breathe={false} shadow={0.4} />}>
        <View pointerEvents="none" style={[s.over, { bottom: crown - 72 }]}>
          <Svg width={120} height={120}>{SPARK.map((d) => <Path key={d} d={d} stroke="#FFFFFF" strokeWidth={3.4} strokeLinecap="round" />)}</Svg>
        </View>
        <View pointerEvents="none" style={[s.over, { bottom: crown - 1 }]}>
          <Image source={require('../../../../assets/onboarding/scope.png')} style={{ height: SCOPE_H, width: 30 }} resizeMode="contain" accessibilityIgnoresInvertColors />
        </View>
      </Room>
      <View style={s.steps}>
        {steps(spot).map(([a, b], i) => (
          <View key={a} style={{ flexDirection: 'row', gap: 14 }}>
            <Text variant="headline" color={soft.violet} style={{ width: 14, fontWeight: '800' }}>{i + 1}</Text>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong" style={{ fontSize: 16.5, lineHeight: 24 }}>{a}</Text>
              <Text variant="label" color={soft.sub} style={{ fontWeight: '400' }}>{b}</Text>
            </View>
          </View>
        ))}
      </View>
    </Stage>
  );
}

const s = StyleSheet.create({
  over: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  steps: { gap: 18, paddingHorizontal: GUTTER + 16, paddingTop: space.xxl },
});
