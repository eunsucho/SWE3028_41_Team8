import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { Doppel } from '@/components/Doppel';
import { HAIR_OF } from '@/components/doppel/shapes';
import { GUTTER, Stage, Title, TopBar, useStageWidth } from '@/components/onboarding/kit';
import { Button, Text } from '@/components/ui';
import { backend } from '@/data';
import { concernsFor, useCatalogVersion } from '@/data/catalog';
import { wheelOrder } from '@/domain/firstTrial';
import { TYPE_NAME } from '@/domain/scalpDegree';
import type { ScalpType } from '@/domain/scalpType';
import { useSession } from '@/state/session';
import { color, soft } from '@/theme/tokens';

const ITEM_H = 50;
const VISIBLE = 5;
type Scroller = { scrollTo: (o: { y: number; animated?: boolean }) => void };

const TYPES: ScalpType[] = ['normal', 'oily', 'dry', 'sensitive', 'dandruff', 'seborrheic', 'inflammatory', 'hair_loss'];

/**
 * 첫 체험 2단계 W2: 방금 알게 된 유형에서 가장 신경 쓰이는 고민 하나 (Figma 26번 13).
 * 선택지는 그 유형의 고민만(성분 사전 v0.3 concerns). 사진 근거와 바로 이어지는 고민(★)이 가운데서 시작한다.
 * 고른 고민은 프로필 concerns에 저장하고, 샴푸 궁합(W4)이 이 고민 기준으로 판정한다.
 */
export default function Concern() {
  useCatalogVersion();
  const params = useLocalSearchParams<{ type?: string }>();
  const type: ScalpType = TYPES.includes(params.type as ScalpType) ? (params.type as ScalpType) : 'normal';
  const { items: CONCERNS, start: START } = useMemo(() => wheelOrder(concernsFor(type), type), [type]);
  const { refreshProfile } = useSession();
  const width = useStageWidth();
  const { height } = useWindowDimensions();
  const [hop, setHop] = useState(0);
  const [index, setIndex] = useState(START);
  const [busy, setBusy] = useState(false);
  const [scrollY] = useState(() => new Animated.Value(START * ITEM_H));
  const list = useRef<Scroller | null>(null);

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.max(0, Math.min(CONCERNS.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
    if (i !== index) setHop((v) => v + 1);
    setIndex(i);
  };
  const pick = (i: number) => {
    setIndex(i);
    list.current?.scrollTo({ y: i * ITEM_H, animated: true });
  };

  async function next() {
    setBusy(true);
    const key = CONCERNS[index].key;
    await backend.updateProfile({ concerns: [key] }).catch(() => {});
    backend.track('concern_pick', { concern: key });
    await refreshProfile().catch(() => {});
    setBusy(false);
    router.push('/onboarding/shampoo');
  }

  const hair = HAIR_OF[type];
  return (
    <Stage scroll={false} top={<TopBar step={2} right="건너뛰기" onRight={() => router.push('/onboarding/shampoo')} />}
      footer={<Button label="이 고민으로 정하기" onPress={next} loading={busy} />}>
      <Title over={type === 'normal' ? '양호한 두피에서' : `${TYPE_NAME[type]} 두피에서`}>가장 신경 쓰이는 건?</Title>
      <View style={s.wheel}>
        <View style={s.band} pointerEvents="none" />
        <Animated.ScrollView
          ref={(r) => { list.current = r as unknown as Scroller | null; }}
          showsVerticalScrollIndicator={false}
          snapToInterval={ITEM_H}
          decelerationRate="fast"
          contentOffset={{ x: 0, y: START * ITEM_H }}
          // 웹은 contentOffset을 무시해서, 처음 그려질 때 가운데 항목으로 한 번 옮긴다
          onContentSizeChange={() => list.current?.scrollTo({ y: index * ITEM_H, animated: false })}
          contentContainerStyle={{ paddingVertical: ITEM_H * ((VISIBLE - 1) / 2) }}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
          scrollEventThrottle={16}
          onMomentumScrollEnd={settle}
          onScrollEndDrag={settle}>
          {CONCERNS.map((c, i) => {
            const at = i * ITEM_H;
            const opacity = scrollY.interpolate({ inputRange: [at - 2 * ITEM_H, at - ITEM_H, at, at + ITEM_H, at + 2 * ITEM_H], outputRange: [0.45, 0.72, 1, 0.72, 0.45], extrapolate: 'clamp' });
            const scale = scrollY.interpolate({ inputRange: [at - 2 * ITEM_H, at - ITEM_H, at, at + ITEM_H, at + 2 * ITEM_H], outputRange: [0.72, 0.8, 1, 0.8, 0.72], extrapolate: 'clamp' });
            return (
              <Pressable key={c.key} onPress={() => pick(i)} accessibilityRole="radio" accessibilityState={{ selected: i === index }} accessibilityLabel={c.label}>
                <Animated.View style={[s.item, { opacity, transform: [{ scale }] }]}>
                  <Text color={color.text.primary} numberOfLines={1} style={{ fontSize: 21, lineHeight: 28, letterSpacing: -0.7, fontWeight: i === index ? '700' : '500' }}>{c.label}</Text>
                </Animated.View>
              </Pressable>
            );
          })}
        </Animated.ScrollView>
      </View>
      <View style={s.char} pointerEvents="none">
        <Doppel width={Math.min(width * 0.64, 236, height * 0.28)} expr={CONCERNS[index]?.key === 'nothing' || CONCERNS[index]?.key === 'keep' ? 'joy' : 'worry'} hair={hair.style} colors={hair.colors} hop={hop} shadow={0.22} />
      </View>
    </Stage>
  );
}

const s = StyleSheet.create({
  wheel: { height: ITEM_H * VISIBLE, marginHorizontal: GUTTER },
  band: { position: 'absolute', left: 0, right: 0, top: ITEM_H * ((VISIBLE - 1) / 2) - 4, height: ITEM_H + 8, borderRadius: 30, backgroundColor: '#FFFFFF', boxShadow: soft.shadow },
  item: { height: ITEM_H, alignItems: 'center', justifyContent: 'center' },
  char: { flex: 1, minHeight: 120, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 16 },
});
