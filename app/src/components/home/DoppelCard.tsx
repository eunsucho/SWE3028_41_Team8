import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { TypeWorld } from '@/components/doppel/World';
import { Text } from '@/components/ui';
import { TYPE_LINE } from '@/domain/firstTrial';
import { TYPE_NAME } from '@/domain/scalpDegree';
import type { ScalpType } from '@/domain/scalpType';
import { palette } from '@/theme/tokens';

const H = 320;

/** 홈 맨 위: 내 두피 유형 장면에 사는 두플갱어 (Figma 26번 16). 누르면 통 튄다 */
export function DoppelCard({ type, width, greasy }: { type: ScalpType; width: number; greasy?: boolean }) {
  const [hop, setHop] = useState(0);
  return (
    <Pressable onPress={() => setHop((v) => v + 1)} style={[s.card, { width }]} accessibilityLabel={`${TYPE_NAME[type]}, ${TYPE_LINE[type]}`}>
      <TypeWorld type={type} width={width} height={H} floor={H - 52} body={178} hop={hop} greasy={greasy} radius={34}>
        <View style={s.words} pointerEvents="none">
          <Text variant="bodyStrong" style={{ opacity: 0.62 }}>{TYPE_NAME[type]}</Text>
          <Text style={s.line}>{TYPE_LINE[type]}</Text>
        </View>
      </TypeWorld>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { height: H, borderRadius: 34, boxShadow: '0px 16px 40px rgba(58,42,128,0.18)' },
  words: { position: 'absolute', left: 24, top: 24 },
  line: { fontSize: 23, lineHeight: 32, fontWeight: '800', letterSpacing: -1, color: palette.ink },
});
