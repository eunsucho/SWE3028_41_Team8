import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { TypeWorld } from '@/components/doppel/World';
import { Text } from '@/components/ui';
import { randomChat } from '@/domain/chat';
import type { ScalpType } from '@/domain/scalpType';
import { color, palette } from '@/theme/tokens';

const H = 320;

/** 홈 맨 위: 내 두피 유형 장면에 사는 두플갱어. 홈에 올 때마다 아무 말이나 하나 하고, 누르면 통 튀며 다른 말을 한다 */
export function DoppelCard({ type, width, greasy }: { type: ScalpType; width: number; greasy?: boolean }) {
  const [hop, setHop] = useState(0);
  const [chat, setChat] = useState(() => randomChat());
  const talk = useCallback(() => setChat((c) => randomChat(c)), []);
  useFocusEffect(talk);
  return (
    <Pressable onPress={() => { setHop((v) => v + 1); talk(); }} style={[s.card, { width }]} accessibilityLabel={`두플갱어, ${chat}`}>
      <TypeWorld type={type} width={width} height={H} floor={H - 52} body={178} hop={hop} greasy={greasy} radius={34}>
        <View style={s.place} pointerEvents="none">
          <View style={s.bubble}>
            <Text style={s.words}>{chat}</Text>
          </View>
          <View style={s.tail} />
        </View>
      </TypeWorld>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { height: H, borderRadius: 34, boxShadow: '0px 16px 40px rgba(58,42,128,0.18)' },
  place: { position: 'absolute', left: 0, right: 0, top: 30, alignItems: 'center' },
  bubble: { backgroundColor: color.bg.canvas, borderRadius: 21, paddingHorizontal: 18, paddingVertical: 10 },
  words: { fontSize: 15, lineHeight: 22, fontWeight: '600', letterSpacing: -0.4, color: palette.ink },
  tail: { width: 13, height: 13, marginTop: -8, borderRadius: 3, backgroundColor: color.bg.canvas, transform: [{ rotate: '45deg' }] },
});
