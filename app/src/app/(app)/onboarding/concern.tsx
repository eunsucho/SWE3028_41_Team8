import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { openCapture } from '@/capture/openCapture';
import { LivelyCharacter } from '@/components/Art';
import { Icon } from '@/components/Icon';
import { StepDots } from '@/components/onboarding/StepDots';
import { Text } from '@/components/ui';
import { backend } from '@/data';
import { CONCERNS } from '@/domain/firstTrial';
import { useSession } from '@/state/session';
import { palette, radius, space } from '@/theme/tokens';

const ITEM_H = 52;
const VISIBLE = 5;
const START = CONCERNS.findIndex((c) => c.key === 'oil');
type Scroller = { scrollTo: (o: { y: number; animated?: boolean }) => void };

/**
 * 첫 체험 1단계: 요즘 가장 신경 쓰이는 두피 고민 하나 (Figma 16번 G0′, 보라 배경 휠).
 * 고른 고민은 프로필 concerns에 저장하고, 첫 결과 화면이 이 고민부터 사진으로 답한다.
 * 글씨는 가운데 정렬: 단계 점 → 제목 → 부제, 휠은 남은 공간 가운데, 캐릭터는 버튼 뒤에서 고개를 내민다.
 */
export default function Concern() {
  const { refreshProfile } = useSession();
  const [index, setIndex] = useState(START);
  const [busy, setBusy] = useState(false);
  const [scrollY] = useState(() => new Animated.Value(START * ITEM_H));
  const list = useRef<Scroller | null>(null);

  useFocusEffect(useCallback(() => {
    setStatusBarStyle('light');
    return () => setStatusBarStyle('dark');
  }, []));

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.max(0, Math.min(CONCERNS.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_H))));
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
    openCapture();
  }

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <View style={s.top}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="뒤로" style={s.back}>
          <Icon name="chevron-left" color="#FFFFFF" />
        </Pressable>
        <StepDots step={1} onColor />
      </View>

      <View style={s.head}>
        <Text style={s.title}>{'요즘 가장 신경 쓰이는\n두피 고민은?'}</Text>
        <Text variant="body" color={palette.violetPale} style={s.sub}>첫 결과에서 이것부터 알려 드려요</Text>
      </View>

      <View style={s.middle}>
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
              const opacity = scrollY.interpolate({ inputRange: [at - 2 * ITEM_H, at - ITEM_H, at, at + ITEM_H, at + 2 * ITEM_H], outputRange: [0.28, 0.5, 1, 0.5, 0.28], extrapolate: 'clamp' });
              const scale = scrollY.interpolate({ inputRange: [at - ITEM_H, at, at + ITEM_H], outputRange: [0.9, 1, 0.9], extrapolate: 'clamp' });
              return (
                <Pressable key={c.key} onPress={() => pick(i)} accessibilityRole="radio" accessibilityState={{ selected: i === index }} accessibilityLabel={c.label}>
                  <Animated.View style={[s.item, { opacity, transform: [{ scale }] }]}>
                    <Text variant="headline" color="#FFFFFF" style={{ fontWeight: i === index ? '800' : '600', fontSize: 18 }}>{c.label}</Text>
                  </Animated.View>
                </Pressable>
              );
            })}
          </Animated.ScrollView>
        </View>
        <Text variant="caption" color="rgba(255,255,255,0.6)" style={{ textAlign: 'center' }}>위아래로 굴려서 골라요</Text>
      </View>

      <View style={s.bottom}>
        <View style={s.charBox} pointerEvents="none"><LivelyCharacter type="normal" size={150} /></View>
        <Pressable onPress={next} disabled={busy} accessibilityRole="button" style={({ pressed }) => [s.cta, pressed && { opacity: 0.9 }]}>
          <Text variant="bodyStrong" color={palette.violet} style={{ fontWeight: '800' }}>{busy ? '저장하는 중…' : '이걸로 첫 촬영 하기'}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.violet },
  top: { height: 44, justifyContent: 'center', paddingHorizontal: space.md },
  back: { position: 'absolute', left: space.md, zIndex: 1 },
  head: { alignItems: 'center', paddingHorizontal: space.lg, marginTop: space.lg },
  title: { fontSize: 27, lineHeight: 36, fontWeight: '800', letterSpacing: -0.5, color: '#FFFFFF', textAlign: 'center' },
  sub: { textAlign: 'center', marginTop: space.sm },
  middle: { flex: 1, justifyContent: 'center', gap: space.sm },
  wheel: { height: ITEM_H * VISIBLE, marginHorizontal: space.lg },
  band: { position: 'absolute', left: 0, right: 0, top: ITEM_H * ((VISIBLE - 1) / 2), height: ITEM_H, borderRadius: radius.full, backgroundColor: 'rgba(255,255,255,0.18)' },
  item: { height: ITEM_H, alignItems: 'center', justifyContent: 'center' },
  bottom: { height: 150, justifyContent: 'flex-end', paddingHorizontal: space.lg, paddingBottom: space.md },
  charBox: { position: 'absolute', bottom: 34, alignSelf: 'center' },
  cta: { height: 56, borderRadius: radius.full, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
});
