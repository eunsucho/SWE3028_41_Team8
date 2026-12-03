import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, type GestureResponderEvent, Image, Platform, StyleSheet, View } from 'react-native';

import { Doppel, doppelHeight } from '@/components/Doppel';
import { HAIR_OF } from '@/components/doppel/shapes';
import { Text } from '@/components/ui';
import type { ScalpType } from '@/domain/scalpType';
import { soft } from '@/theme/tokens';
import { Bubble, Gradient, Stage, Title, TopBar, useStageWidth } from './kit';

/** 이만큼(화면 너비의 배수) 문지르면 거품이 다 찬다 */
const RUB = 6;
/** '?' 방울 자리: [왼쪽 비율, 위, 크기]. 거품이 찰수록 앞에서부터 하나씩 열린다 */
const SPOTS: [number, number, number][] = [[0.05, 24, 92], [0.36, 0, 78], [0.02, 152, 76], [0.75, 150, 82]];
const TINY: [number, number, number][] = [[0.31, 112, 22], [0.56, 100, 16], [0.64, 196, 26]];

export const WASH_BG = <><Gradient colors={soft.wash} /><View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '20%', backgroundColor: soft.washFloor }} /></>;

/** 거품이 찬 정도(0~1)에서 열린 방울 수 */
export const openBubbles = (p: number, total: number) => Math.min(total, Math.floor(p * (total + 0.25)));

/**
 * 머리 감기기 (Figma 26번 15-1). 두플갱어 머리를 문지르면 거품이 차고, 방울이 열리며 샴푸 성분 이름이 나온다.
 * 다 차면 잠깐 멈췄다 궁합 결과로. 화면 읽기를 켰거나 문지르기 어려우면 '바로 보기'.
 */
export function WashGame({ type, names, onDone }: { type: ScalpType; names: string[]; onDone: () => void }) {
  const width = useStageWidth();
  const [p, setP] = useState(0);
  const [done, setDone] = useState(false);
  const [rubbing, setRubbing] = useState(false);
  const [foam] = useState(() => new Animated.Value(0));
  const [sway] = useState(() => new Animated.Value(0));
  const st = useRef({ p: 0, x: 0, y: 0, from: 0, open: 0 });
  const total = Math.max(1, Math.min(SPOTS.length, names.length || SPOTS.length));

  useEffect(() => {
    // 웹은 화면 읽기를 켰는지 알 수 없어 항상 true를 준다. '바로 보기'로 건너뛰면 된다
    if (Platform.OS === 'web') return;
    AccessibilityInfo.isScreenReaderEnabled().then((on) => { if (on) onDone(); }, () => {});
    // 들어올 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!done) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const t = setTimeout(onDone, 1100);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  function start(e: GestureResponderEvent) {
    st.current.x = e.nativeEvent.pageX;
    st.current.y = e.nativeEvent.pageY;
    st.current.from = e.nativeEvent.pageX;
    setRubbing(true);
  }
  function move(e: GestureResponderEvent) {
    const c = st.current;
    const { pageX, pageY } = e.nativeEvent;
    c.p = Math.min(1, c.p + Math.hypot(pageX - c.x, pageY - c.y) / (width * RUB));
    c.x = pageX;
    c.y = pageY;
    foam.setValue(c.p);
    sway.setValue(Math.max(-1, Math.min(1, (pageX - c.from) / 90)));
    const opened = openBubbles(c.p, total);
    if (opened !== c.open) { c.open = opened; Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); }
    setP(Math.round(c.p * 50) / 50);
    if (c.p >= 1) setDone(true);
  }
  function end() {
    setRubbing(false);
    Animated.spring(sway, { toValue: 0, useNativeDriver: false }).start();
  }

  const body = Math.min(width * 0.74, 290);
  const bodyH = doppelHeight(body);
  const foamW = body * 0.78;
  const open = openBubbles(p, total);
  const hair = HAIR_OF[type];
  return (
    <Stage scroll={false} background={WASH_BG} top={<TopBar step={3} right="바로 보기" onRight={onDone} />}
      footer={
        <View style={{ alignItems: 'center', gap: 14, paddingBottom: 8 }}>
          <View style={s.track}><Animated.View style={[s.fill, { width: foam.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></View>
          <Text variant="bodyStrong">{done ? '다 감았어요' : p > 0.7 ? '거품이 거의 찼어요' : p > 0.05 ? '거품이 차고 있어요' : '머리를 문질러 주세요'}</Text>
        </View>
      }>
      <Title sub="문지르면 거품 속에서 성분이 나와요">두플갱어 머리를 감겨 주세요</Title>
      <View style={{ flex: 1 }} accessibilityLabel="머리 문지르기" onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false} onResponderGrant={start} onResponderMove={move} onResponderRelease={end} onResponderTerminate={end}>
        {SPOTS.slice(0, total).map(([x, y, d], i) => (
          <View key={i} pointerEvents="none" style={{ position: 'absolute', left: width * x, top: y, transform: [{ scale: i < open ? 1 : 0.8 }] }}>
            <Bubble size={d}>
              {i < open
                ? names[i] ? <Text variant="caption" style={s.ing} numberOfLines={3}>{names[i]}</Text> : null
                : <Text style={{ fontSize: 24, lineHeight: 30, fontWeight: '700' }}>?</Text>}
            </Bubble>
          </View>
        ))}
        {TINY.map(([x, y, d]) => <View key={x} pointerEvents="none" style={{ position: 'absolute', left: width * x, top: y }}><Bubble size={d} /></View>)}
        <Image source={require('../../../assets/onboarding/bottle.png')} style={s.bottle} resizeMode="contain" accessibilityIgnoresInvertColors />
        <View pointerEvents="none" style={s.char}>
          <Animated.View style={{ transformOrigin: ['50%', '100%', 0], transform: [{ rotate: sway.interpolate({ inputRange: [-1, 1], outputRange: ['-4deg', '4deg'] }) }] }}>
            <Doppel width={body} expr={done ? 'joy' : rubbing || p > 0.05 ? 'scrub' : 'hello'} hair={p > 0.3 ? 'joy' : hair.style} colors={hair.colors} faceDy={110} breathe={!rubbing} shadow={0.28} />
            <Animated.Image source={require('../../../assets/onboarding/foam.png')} resizeMode="stretch" accessibilityIgnoresInvertColors style={{
              position: 'absolute', left: (body - foamW) / 2, bottom: bodyH - foamW * 0.4, width: foamW, height: foamW * 0.5,
              transformOrigin: ['50%', '80%', 0],
              opacity: foam.interpolate({ inputRange: [0, 0.06], outputRange: [0, 1], extrapolate: 'clamp' }),
              transform: [{ scale: foam.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.05] }) }],
            }} />
          </Animated.View>
        </View>
      </View>
    </Stage>
  );
}

const s = StyleSheet.create({
  track: { width: 220, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.7)', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: soft.violet },
  ing: { fontWeight: '700', textAlign: 'center', paddingHorizontal: 8, fontSize: 12.5, lineHeight: 17 },
  bottle: { position: 'absolute', right: 26, top: 0, width: 68, height: 134, transform: [{ rotate: '-24deg' }] },
  char: { position: 'absolute', left: 0, right: 0, bottom: 14, alignItems: 'center' },
});
