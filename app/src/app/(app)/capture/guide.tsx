import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { Button, NavBar, Notice, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { color, radius, space } from '@/theme/tokens';

const TIPS = [
  ['같은 자리', '정수리 가르마 중앙처럼 매번 같은 곳을 찍어요.'],
  ['렌즈를 밀착', '현미경 렌즈를 두피에 살짝 대고 흔들리지 않게 잡아요.'],
  ['같은 조건', '감은 지 비슷한 시간에 찍어야 비교가 정확해요.'],
] as const;

export default function Guide() {
  const params = useLocalSearchParams<{ experimentId?: string; baseline?: string }>();
  const baseline = params.baseline === '1';
  useEffect(() => {
    backend.track('capture_guide', { experiment: Boolean(params.experimentId), baseline });
  }, [params.experimentId, baseline]);
  return (
    <Screen
      header={<NavBar leading="close" onLeading={() => router.back()} />}
      footer={<Button label="촬영 시작" icon="camera" onPress={() => router.replace({ pathname: '/capture/camera', params })} />}>
      <Text variant="title1">{baseline ? '실험 시작 전\n기준 사진을 찍어요' : '찍기 전에\n세 가지만 확인해요'}</Text>
      {baseline && (
        <Text color={color.text.secondary}>
          오늘 같은 자리를 두 번 찍어 주세요. 두 장의 차이만큼은 촬영 흔들림으로 보고, 그보다 큰 변화만 변화로 알려드려요.
        </Text>
      )}
      {TIPS.map(([title, body], i) => (
        <View key={title} style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ width: 28, height: 28, borderRadius: radius.full, backgroundColor: color.bg.accentSubtle, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="label" color={color.text.accent}>{String(i + 1)}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="headline">{title}</Text>
            <Text color={color.text.secondary}>{body}</Text>
          </View>
        </View>
      ))}
      <Notice>
        <Text variant="caption" color={color.text.secondary}>사진이 흐리거나 어두우면 다시 찍어 달라고 안내해 드려요.</Text>
      </Notice>
    </Screen>
  );
}
