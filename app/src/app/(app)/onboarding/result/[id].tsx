import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Doppel, type Expression } from '@/components/Doppel';
import { tuftsOf, useReduceMotion } from '@/components/FriendCharacter';
import { SymptomCard } from '@/components/home/SymptomCard';
import { Icon } from '@/components/Icon';
import { StepDots } from '@/components/onboarding/StepDots';
import { Button, Text } from '@/components/ui';
import { backend, type Observation } from '@/data';
import { TYPE_BLURB, photoSentence } from '@/domain/firstTrial';
import { TYPE_NAME } from '@/domain/scalpDegree';
import { symptomDegrees } from '@/domain/symptoms';
import { useSession } from '@/state/session';
import { fonts, palette, radius, space } from '@/theme/tokens';

const BALD = ['#C9C4D6', '#C9C4D6', '#C9C4D6'];
// 고민하는 동안 휙휙 바뀌는 머리카락 색 (유형 그림의 색들)
const GUESS = [
  ['#FDCC00', '#FDCC00', '#FDCC00'], ['#FD8EAF', '#FD8EAF', '#FD8EAF'], ['#6DBFF2', '#6DBFF2', '#6DBFF2'],
  ['#6A4DE4', '#6A4DE4', '#6A4DE4'], ['#FDCC00', '#FE8FB1', '#FDCC00'], ['#6A4DE4', '#FECE00', '#FC8DAE'],
];
const CONFETTI = ['#FECE00', '#FC8DAE', '#FFFFFF', '#6DBFF2'];

type Phase = 'bald' | 'think' | 'guess' | 'done';

function particle(word: string, a: string, b: string) {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0 ? a : b;
}

/** 색종이 몇 조각이 위에서 흩날린다 (판정 순간 한 번) */
function Confetti({ go }: { go: boolean }) {
  const [pieces] = useState(() => Array.from({ length: 16 }, (_, k) => ({ v: new Animated.Value(0), x: (k * 53) % 340, r: (k * 37) % 360, d: 900 + (k % 5) * 160 })));
  useEffect(() => {
    if (!go) return;
    Animated.stagger(30, pieces.map((p) => Animated.timing(p.v, { toValue: 1, duration: p.d, easing: Easing.out(Easing.quad), useNativeDriver: true }))).start();
  }, [go, pieces]);
  if (!go) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, k) => (
        <Animated.View key={k} style={{
          position: 'absolute', left: 10 + p.x, top: 60, width: 9, height: 9, borderRadius: 2, backgroundColor: CONFETTI[k % 4],
          opacity: p.v.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
          transform: [{ translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, 320] }) }, { rotate: `${p.r}deg` }],
        }} />
      ))}
    </View>
  );
}

/**
 * 첫 촬영 결과 = 두피 유형 판정 (12/3, 호그와트 모자처럼).
 * 머리카락 없는 회색 두플갱어 → "흐음…" 갸웃 → 몸이 진해지며 짧은 머리카락 색이 휙휙 바뀌다 느려지고 → "정했다!" 유형 색으로 쭉 자란다.
 * 그다음 고민 고르기(concern) → 샴푸 등록(shampoo)으로 이어진다.
 */
export default function FirstResult() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useSession();
  const [obs, setObs] = useState<Observation | null>(null);
  const reduce = useReduceMotion();
  const win = useWindowDimensions();
  const [phase, setPhase] = useState<Phase>('bald');
  const [guess, setGuess] = useState(0);
  const [hop, setHop] = useState(0);
  const [shake, setShake] = useState(0);
  const [bubble, setBubble] = useState<string | null>(null);

  useEffect(() => {
    if (id) backend.getObservation(id).then(setObs).catch(() => {});
  }, [id]);

  useFocusEffect(useCallback(() => {
    setStatusBarStyle('light');
    return () => setStatusBarStyle('dark');
  }, []));

  const r = obs?.result;
  const type = r?.scalp_type ?? 'normal';
  const deg = symptomDegrees(r);
  const name = profile?.nickname?.trim() || '';
  const typeName = TYPE_NAME[type];

  // 판정 연출. 결과가 오면 시작, '동작 줄이기'면 바로 판정
  useEffect(() => {
    if (!r || reduce !== false) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, f: () => void) => timers.push(setTimeout(f, ms));
    at(1200, () => { setPhase('think'); setBubble('흐음…'); setShake((v) => v + 1); });
    at(2400, () => { setPhase('guess'); setBubble(`기름기…? 아니, 붉은기…?`); });
    let t = 2600;
    let d = 110;
    for (let k = 0; k < 12; k++) {
      at(t, () => setGuess((g) => g + 1));
      t += d;
      d *= 1.12;
    }
    at(t + 100, () => setBubble('정했다!'));
    at(t + 650, () => { setBubble(null); setPhase('done'); setHop((v) => v + 1); });
    at(t + 1900, () => setHop((v) => v + 1));
    return () => timers.forEach(clearTimeout);
  }, [r, reduce]);

  const done = Boolean(r) && (phase === 'done' || reduce === true);
  const colors = done ? tuftsOf(type) : phase === 'guess' ? GUESS[guess % GUESS.length] : BALD;
  const expr: Expression = done ? 'happy' : phase === 'bald' ? 'calm' : 'open';
  const close = () => router.replace('/');

  // 판정 문구는 살짝 올라오며 나타난다
  const [show] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!done) return;
    Animated.timing(show, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [done, show]);

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: space.xl }} scrollEnabled={done}>
        {/* 판정 전에는 보라 무대가 화면을 거의 다 채우고, 판정 뒤 아래에 오늘 두피 카드가 붙는다 */}
        <View style={[s.hero, { minHeight: done ? 520 : win.height * 0.8 }]}>
          <SafeAreaView edges={['top']}>
            <View style={s.top}>
              <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel="닫기" style={s.back}>
                <Icon name="close" color="#FFFFFF" />
              </Pressable>
              <StepDots step={1} onColor />
            </View>
          </SafeAreaView>

          <View style={s.titleBox}>
            {!done ? (
              <Text style={s.title}>
                {name ? <><Text style={s.round}>{name}</Text>{' 님의'}</> : '내'}{' 두플갱어,\n어떤 머리카락이 날까요?'}
              </Text>
            ) : (
              <Animated.View style={{ opacity: show, transform: [{ translateY: show.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
                <Text style={s.title}>
                  {name ? `${name} 님의 두피는\n` : '내 두피는\n'}<Text style={[s.round, { color: palette.yellow }]}>{typeName}</Text>{particle(typeName, '이에요', '예요')}
                </Text>
                <Text variant="body" color="#FFFFFF" style={s.body}>{`${TYPE_BLURB[type]} ${photoSentence(deg)}`}</Text>
              </Animated.View>
            )}
          </View>

          <View style={s.stage}>
            <Doppel size={230} colors={colors} gray={phase === 'bald' || phase === 'think' || !r} tuft={done ? 1 : phase === 'guess' ? 0.55 : 0}
              expr={expr} hop={hop} shake={shake} />
            {bubble && <View style={s.bubble}><Text style={s.bubbleText}>{bubble}</Text></View>}
          </View>
          <Confetti go={done && reduce === false} />
        </View>

        {done && r && (
          <View style={{ paddingHorizontal: space.lg, marginTop: space.lg }}>
            <SymptomCard deg={deg} changes={{}} onPress={() => router.push(`/report/${obs!.id}`)} />
          </View>
        )}
      </ScrollView>

      <SafeAreaView edges={['bottom']} style={s.footer}>
        <Button label="내 고민 고르기" disabled={!done}
          onPress={() => router.push({ pathname: '/onboarding/concern', params: { type } })} />
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.lavender },
  hero: { backgroundColor: palette.violet, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl, minHeight: 520, overflow: 'hidden' },
  top: { height: 44, justifyContent: 'center', paddingHorizontal: space.md },
  back: { position: 'absolute', left: space.md, zIndex: 1 },
  titleBox: { paddingHorizontal: space.lg, marginTop: space.lg, minHeight: 150, alignItems: 'center' },
  title: { fontSize: 28, lineHeight: 38, fontWeight: '800', letterSpacing: -0.6, color: '#FFFFFF', textAlign: 'center' },
  round: { fontFamily: fonts.round, fontWeight: 'normal', fontSize: 30, color: '#FFFFFF' },
  body: { lineHeight: 22, textAlign: 'center', marginTop: space.sm, opacity: 0.92 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', marginTop: space.md, marginBottom: -6 },
  bubble: {
    position: 'absolute', top: 6, right: space.lg, maxWidth: 170, backgroundColor: '#FFFFFF', borderRadius: 18,
    paddingHorizontal: 14, paddingVertical: 9,
  },
  bubbleText: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: palette.ink },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.sm, backgroundColor: palette.lavender },
});
