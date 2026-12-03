import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Doppel, type Expression } from '@/components/Doppel';
import { GREASY, HAIR_OF } from '@/components/doppel/shapes';
import { Stage, Title, TopBar, useStageWidth } from '@/components/onboarding/kit';
import { Button, Text } from '@/components/ui';
import type { ScalpType } from '@/domain/scalpType';
import { palette } from '@/theme/tokens';

const LOOKS: { type: ScalpType | null; expr: Expression; line: string }[] = [
  { type: null, expr: 'hello', line: '처음에는 하얀 모습이에요' },
  { type: 'oily', expr: 'side', line: '기름이 많이 차면 머리가 처져요' },
  { type: 'sensitive', expr: 'calm', line: '두피가 붉으면 볼이 빨개져요' },
  { type: 'dandruff', expr: 'up', line: '비듬이 생기면 머리에 쌓여요' },
];
const LOOK_MS = 2800;

/** 온보딩: 두플갱어가 무엇인지 소개 (12/4). 한 마리가 저절로 모습을 바꾸며 보여 준다. 다음은 이름 짓기 */
export default function Meet() {
  const width = useStageWidth();
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % LOOKS.length), LOOK_MS);
    return () => clearInterval(t);
  }, []);
  const { type, expr, line } = LOOKS[i];
  const hair = type === 'oily' ? { style: 'droop' as const, colors: GREASY } : type && HAIR_OF[type];
  return (
    <Stage top={<TopBar step={0} onBack={null} />} footer={<Button label="이름 지어 주기" onPress={() => router.push('/onboarding/name')} />}>
      <Title>{'내 두피를 똑 닮은\n두플갱어예요'}</Title>
      <View style={s.body}>
        <Doppel width={width * 0.6} blank={!type} expr={expr} hair={hair?.style ?? null} colors={hair?.colors} hop={i}
          blush={type === 'sensitive'} snow={type === 'dandruff'} shadow={0.26} />
        <Text style={s.line}>{line}</Text>
      </View>
    </Stage>
  );
}

const s = StyleSheet.create({
  body: { flex: 1, minHeight: 300, alignItems: 'center', justifyContent: 'center', gap: 40 },
  line: { fontSize: 18, lineHeight: 26, fontWeight: '600', color: palette.ink, textAlign: 'center' },
});
