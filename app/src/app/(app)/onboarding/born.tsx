import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Doppel } from '@/components/Doppel';
import { useReduceMotion } from '@/components/FriendCharacter';
import { Room, Stage, TextButton, Title, TopBar } from '@/components/onboarding/kit';
import { Button, Text } from '@/components/ui';
import { useSession } from '@/state/session';
import { palette, soft, space } from '@/theme/tokens';

/** 온보딩: 이름이 적힌 내 두플갱어 카드 (Figma 26번 4). 여기서 첫 촬영 준비로 간다 */
export default function Born() {
  const params = useLocalSearchParams<{ name?: string }>();
  const { profile } = useSession();
  const name = (params.name || profile?.nickname || '').trim();
  const [hop, setHop] = useState(0);
  const reduce = useReduceMotion();
  const { height } = useWindowDimensions();
  const card = Math.min(326, height * 0.4);

  // 카드가 아래에서 올라와 살짝 기울어지며 놓이고, 두플갱어가 한 번 튄다
  const [pop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce == null) return;
    if (reduce) { pop.setValue(1); return; }
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 45, delay: 150, useNativeDriver: true }).start();
    const t = setTimeout(() => setHop((v) => v + 1), 700);
    return () => clearTimeout(t);
  }, [reduce, pop]);

  return (
    <Stage top={<TopBar step={0} onBack={null} />} footer={
      <>
        <Text variant="label" color={soft.sub} style={{ textAlign: 'center', marginBottom: space.sm }}>준비물  USB 두피 현미경 · 1분</Text>
        <Button label="첫 촬영 준비하기" onPress={() => router.push('/onboarding/device')} />
        <TextButton label="나중에 찍기" onPress={() => router.replace('/')} />
      </>
    }>
      <Title>{name ? '이름이 생겼어요' : '내 두플갱어예요'}</Title>
      <View style={{ flex: 1, justifyContent: 'center', gap: height < 700 ? space.lg : space.xxl }}>
        <Animated.View style={[s.card, {
          opacity: pop.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }),
          transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [120, 0] }) }, { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['6deg', '-3.5deg'] }) }],
        }]}>
          <Pressable onPress={() => setHop((v) => v + 1)} accessibilityLabel="두플갱어 카드">
            <Room height={card} floor={58} char={<Doppel width={Math.min(188, card * 0.58)} blank expr="hello" hop={hop} shadow={0.4} />}>
              <View style={{ padding: 24, paddingTop: 22 }}>
                <Text style={s.name} numberOfLines={1}>{name || '두플갱어'}</Text>
                <Text variant="label" style={{ opacity: 0.62, fontWeight: '600' }}>첫 촬영 전</Text>
              </View>
            </Room>
          </Pressable>
        </Animated.View>
        <Text style={s.body}>{'두피를 찍으면 머리카락이 나요.\n색은 두피 유형마다 달라요.'}</Text>
      </View>
    </Stage>
  );
}

const s = StyleSheet.create({
  card: { alignSelf: 'center', width: 256, borderRadius: 34, boxShadow: '0px 22px 46px rgba(58,42,128,0.26)' },
  name: { fontSize: 27, lineHeight: 34, fontWeight: '800', letterSpacing: -1, color: palette.ink },
  body: { fontSize: 16, lineHeight: 25, fontWeight: '500', textAlign: 'center', color: palette.ink },
});
