import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FRIEND_CYCLE, FriendCharacter, useReduceMotion } from '@/components/FriendCharacter';
import { Text } from '@/components/ui';
import { SYMPTOMS } from '@/domain/symptoms';
import { INTRO_SEEN_KEY } from '@/state/intro';
import { palette, radius, space } from '@/theme/tokens';


const PAGES = [
  { title: '두피도\n피부예요', body: '눈으로는 잘 안 보이는 두피 상태를\n현미경으로 들여다봐요.' },
  { title: '찍으면\n보여요', body: '기름기, 붉은기, 각질, 비듬, 뾰루지를\n사진 한 장으로 살펴봐요.' },
  { title: '두피 친구와\n함께 기록해요', body: '내 두피 유형에 맞는 친구가 생기고,\n두피가 달라지면 친구도 달라져요.' },
] as const;

/** 처음 켰을 때 안내 3장 (11/30). 넘길 때마다 캐릭터에 작은 움직임이 붙는다 */
export default function Intro() {
  const [i, setI] = useState(0);
  const win = useWindowDimensions();
  const reduce = useReduceMotion();
  const last = i === PAGES.length - 1;
  const size = Math.min(win.width * 0.72, 300);

  useFocusEffect(useCallback(() => {
    setStatusBarStyle('light');
    return () => setStatusBarStyle('dark');
  }, []));

  // 장이 바뀔 때 글자가 아래에서 살짝 올라오며 나타난다
  const [enter] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduce !== false) return;
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [i, reduce, enter]);

  const done = () => {
    AsyncStorage.setItem(INTRO_SEEN_KEY, '1').catch(() => {});
    router.replace('/login');
  };

  return (
    <View style={s.screen}>
      <SafeAreaView edges={['top']} style={s.top}>
        <View style={s.dots}>
          {PAGES.map((_, k) => <View key={k} style={[s.dot, k === i && s.dotOn]} />)}
        </View>
        {!last && (
          <Pressable onPress={done} hitSlop={12} accessibilityRole="button">
            <Text variant="label" color="#FFFFFF" style={{ fontWeight: '700' }}>건너뛰기</Text>
          </Pressable>
        )}
      </SafeAreaView>

      <View style={s.stage}>
        {i === 0 && <Silhouette size={size} />}
        {i === 1 && <Symptoms size={size} reduce={reduce} />}
        {i === 2 && <FriendCharacter colors={FRIEND_CYCLE[0]} size={size} silhouette delay={200} />}
      </View>

      <Animated.View style={[s.text, {
        opacity: enter,
        transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
      }]}>
        <Text style={s.title}>{PAGES[i].title}</Text>
        <Text variant="body" color="rgba(255,255,255,0.9)" style={{ lineHeight: 24 }}>{PAGES[i].body}</Text>
      </Animated.View>

      <SafeAreaView edges={['bottom']} style={s.footer}>
        <Pressable onPress={() => (last ? done() : setI(i + 1))} accessibilityRole="button" style={s.button}>
          <Text variant="bodyStrong" color={palette.ink} style={{ fontWeight: '700' }}>{last ? '시작하기' : '다음'}</Text>
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

/** 1장: 머리카락 없는 회색 실루엣 + 렌즈 동그라미가 천천히 훑고 지나간다 */
function Silhouette({ size }: { size: number }) {
  const reduce = useReduceMotion();
  const [scan] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce !== false) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(scan, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(scan, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [reduce, scan]);
  const lens = size * 0.34;
  return (
    <View style={{ width: size, height: size }}>
      <FriendCharacter colors={['#C9C4D6', '#C9C4D6', '#C9C4D6']} size={size} silhouette bald breathe={false} />
      <Animated.View style={[s.lens, {
        width: lens, height: lens, borderRadius: lens / 2, top: size * 0.3,
        transform: [{ translateX: scan.interpolate({ inputRange: [0, 1], outputRange: [size * 0.12, size * 0.88 - lens] }) }],
      }]} />
    </View>
  );
}

/** 2장: 증상 다섯 가지가 캐릭터 둘레에 하나씩 톡 떠오른다 */
function Symptoms({ size, reduce }: { size: number; reduce: boolean | null }) {
  const pops = useState(() => SYMPTOMS.map(() => new Animated.Value(0)))[0];
  useEffect(() => {
    if (reduce == null) return;
    if (reduce) { pops.forEach((p) => p.setValue(1)); return; }
    const a = Animated.stagger(180, pops.map((p) => Animated.spring(p, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true })));
    a.start();
    return () => a.stop();
  }, [reduce, pops]);
  const spots = [[0.02, 0.18], [0.66, 0.1], [0.74, 0.52], [-0.02, 0.56], [0.38, 0.0]];
  return (
    <View style={{ width: size, height: size }}>
      <FriendCharacter colors={['#C9C4D6', '#C9C4D6', '#C9C4D6']} size={size} silhouette bald breathe={false} />
      {SYMPTOMS.map((sy, k) => (
        <Animated.View key={sy.key} style={[s.symptom, {
          left: spots[k][0] * size, top: spots[k][1] * size, opacity: pops[k],
          transform: [{ scale: pops[k].interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
        }]}>
          <View style={[s.symDot, { backgroundColor: sy.color }]} />
          <Text variant="label" style={{ fontWeight: '700' }}>{sy.label}</Text>
        </Animated.View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.violet },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingTop: space.sm },
  dots: { flexDirection: 'row', gap: 6, paddingVertical: space.sm },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotOn: { width: 18, backgroundColor: '#FFFFFF' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  text: { paddingHorizontal: space.lg, paddingTop: space.lg, gap: space.sm, minHeight: 170 },
  title: { fontSize: 32, lineHeight: 40, fontWeight: '800', letterSpacing: -1, color: '#FFFFFF' },
  footer: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  button: { height: 56, borderRadius: radius.full, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
  lens: { position: 'absolute', borderWidth: 3, borderColor: '#FFFFFF', backgroundColor: 'rgba(255,255,255,0.18)' },
  symptom: {
    position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF',
    borderRadius: radius.full, paddingHorizontal: 12, paddingVertical: 7,
  },
  symDot: { width: 10, height: 10, borderRadius: 5 },
});
