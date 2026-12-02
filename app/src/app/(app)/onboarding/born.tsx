import { useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { openCapture } from '@/capture/openCapture';
import { Doppel, type Expression } from '@/components/Doppel';
import { useReduceMotion } from '@/components/FriendCharacter';
import { Button, Text } from '@/components/ui';
import { useSession } from '@/state/session';
import { fonts, palette, space } from '@/theme/tokens';

const BALD = ['#C9C4D6', '#C9C4D6', '#C9C4D6'] as const;

type Step = { title: (name: string) => ReactNode; expr: Expression; cta: string; bubble?: string };

const Name = ({ children }: { children: string }) => <Text style={s.name}>{children}</Text>;

/** 온보딩 2~5 (12/3): 두플갱어 탄생 → 머리는 어떻게 날까? → 첫 촬영하고 리포트 받기 → 카메라 권한 → 촬영 흐름 */
const STEPS: Step[] = [
  { title: (n) => (n ? <><Name>{n}</Name>{' 님의\n두플갱어가 태어났어요'}</> : '내 두플갱어가\n태어났어요'), expr: 'calm', cta: '다음' },
  { title: () => '두플갱어 머리는\n어떻게 날까요?', expr: 'wonder', cta: '다음', bubble: '?' },
  { title: () => '첫 촬영을 하고\n리포트를 받아 봐요!', expr: 'wink', cta: '촬영하러 가기' },
  { title: () => '두피를 가까이 찍으려고\n카메라를 써요', expr: 'open', cta: '카메라 허용하기' },
];

export default function Born() {
  const params = useLocalSearchParams<{ name?: string }>();
  const { profile } = useSession();
  const name = (params.name || profile?.nickname || '').trim();
  const [i, setI] = useState(0);
  const [hop, setHop] = useState(0);
  const [shake, setShake] = useState(0);
  const [permission, requestPermission] = useCameraPermissions();
  const reduce = useReduceMotion();
  const step = STEPS[i];

  // 처음 들어오면 아래에서 퐁 하고 나타난다
  const [pop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce == null) return;
    if (reduce) { pop.setValue(1); return; }
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 50, delay: 200, useNativeDriver: true }).start();
  }, [reduce, pop]);

  // 장이 바뀔 때 제목이 살짝 올라오며 바뀌고, 두플갱어가 반응한다
  const [enter] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduce !== false) return;
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [i, reduce, enter]);
  useEffect(() => {
    const t = setTimeout(() => (i === 1 ? setShake((v) => v + 1) : setHop((v) => v + 1)), 250);
    return () => clearTimeout(t);
  }, [i]);

  const camera = () => {
    router.replace('/');
    openCapture();
  };

  async function next() {
    if (i < 2) return setI(i + 1);
    if (i === 2) {
      // 이미 허용했거나 웹이면 권한 장은 건너뛴다
      if (Platform.OS === 'web' || permission?.granted) return camera();
      return setI(3);
    }
    const r = await requestPermission();
    if (r.granted) camera();
  }

  const denied = i === 3 && permission && !permission.granted && !permission.canAskAgain;

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <View style={s.dots}>
        {STEPS.map((_, k) => <View key={k} style={[s.dot, k === i && s.dotOn]} />)}
      </View>

      <Animated.View style={[s.head, { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>
        <Text style={s.title}>{step.title(name)}</Text>
      </Animated.View>

      <Pressable style={s.stage} onPress={() => setHop((v) => v + 1)} accessibilityLabel="두플갱어">
        <View style={s.glow} />
        <View style={s.ground} />
        <Animated.View style={{ opacity: pop, transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) }, { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
          <Doppel size={250} colors={BALD} gray tuft={0} expr={step.expr} hop={hop} shake={shake} />
        </Animated.View>
        {step.bubble && (
          <View style={s.bubble}><Text style={s.bubbleText}>{step.bubble}</Text></View>
        )}
      </Pressable>

      <View style={s.footer}>
        {denied && <Text variant="caption" color={palette.ink} style={{ textAlign: 'center' }}>설정에서 카메라를 허용하면 찍을 수 있어요</Text>}
        <Button label={step.cta} onPress={next} icon={i >= 2 ? 'camera' : undefined} />
        {i === 3 && <Button variant="ghost" label="나중에" onPress={() => router.replace('/')} />}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.lavender },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center', paddingTop: space.md },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.lavenderStrong },
  dotOn: { width: 18, backgroundColor: palette.violet },
  head: { paddingHorizontal: space.xl, paddingTop: space.xxl, minHeight: 130 },
  title: { fontSize: 28, lineHeight: 38, fontWeight: '800', letterSpacing: -0.6, color: palette.ink, textAlign: 'center' },
  name: { fontFamily: fonts.round, fontSize: 30, lineHeight: 38, fontWeight: 'normal', color: palette.violet },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 300, height: 300, borderRadius: 150, backgroundColor: palette.lavenderStrong, opacity: 0.45 },
  // 발밑 그림자: 떠 있지 않고 서 있는 느낌
  ground: { position: 'absolute', width: 210, height: 22, borderRadius: 11, backgroundColor: palette.lavenderStrong, top: '50%', marginTop: 118 },
  bubble: {
    position: 'absolute', top: '22%', right: '20%', minWidth: 52, height: 52, borderRadius: 26, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: palette.lavenderStrong,
  },
  bubbleText: { fontFamily: fonts.round, fontSize: 26, color: palette.violet, fontWeight: 'normal' },
  footer: { paddingHorizontal: space.xl, paddingBottom: space.sm, gap: space.xs },
});
