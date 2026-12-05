import { memo, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import { useReduceMotion } from '@/components/FriendCharacter';
import {
  blushX, BODY, BODY_H, BODY_W, closedEye, FACES, FRINGE, FRINGE_SHINE, MIX, SNOW_CAP, TUFTS, type Expression, type HairStyle, type TuftColors,
} from './doppel/shapes';

export type { Expression, HairStyle, TuftColors } from './doppel/shapes';

// 그림판: 머리카락 끝까지 들어가게 몸보다 넉넉하게
const VB = { x: -760, y: -440, w: 1520, h: 1400 };
const VIEWBOX = `${VB.x} ${VB.y} ${VB.w} ${VB.h}`;
// 머리카락이 자라고 흔들리는 축 (정수리 조금 아래, 그림판 안 비율)
const ROOT = [`${((0 - VB.x) / VB.w) * 100}%`, `${((60 - VB.y) / VB.h) * 100}%`];
const FLOOR = ['50%', `${((BODY_H - VB.y) / VB.h) * 100}%`];
const INK_FACE = '#1B1824';

/** 몸 너비 → 몸 높이 (머리카락 빼고) */
export const doppelHeight = (width: number) => (width * BODY_H) / BODY_W;

const Face = memo(function Face({ expr, ink, closed, dy }: { expr: Expression; ink: string; closed: boolean; dy: number }) {
  const face = FACES[expr];
  return (
    <G y={dy}>
      <G fill="none" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
        {face.strokes.map((p) => <Path key={p.d} d={p.d} strokeWidth={p.w} />)}
        {closed && face.eyes.map((e) => <Path key={e.cx} d={closedEye(e)} strokeWidth={38} />)}
      </G>
      {[...(closed ? [] : face.eyes), ...(face.dots ?? [])].map((e) => (
        <Ellipse key={`${e.cx} ${e.cy}`} cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={ink} transform={e.rot ? `rotate(${e.rot} ${e.cx} ${e.cy})` : undefined} />
      ))}
      {face.grin && <><Path d={face.grin.mouth} fill={ink} /><Path d={face.grin.tongue} fill="#FF8FB1" /></>}
    </G>
  );
});

/**
 * 두플갱어 (12/3, Figma 26번). 몸 너비만 정하면 되고, 이 뷰의 아래 끝이 바닥이다 (머리카락은 위로 넘쳐 그려진다).
 * - blank: 첫 촬영 전 하얀 두플갱어. false로 바뀌면 몸이 천천히 까매진다
 * - hair: 머리카락 모양. null이면 없음. 새로 나거나 모양이 바뀌면 가닥이 하나씩 튀며 자란다
 * - hop / shake: 값이 바뀔 때마다 한 번 통 튀기 / 갸웃갸웃
 * - snow(비듬성) / blush(민감성·지루성): 유형 장면에서 쓰는 덧그림
 * '동작 줄이기'가 켜져 있으면 마지막 모습만 보여 준다.
 */
export function Doppel({ width, expr = 'hello', hair = null, colors = MIX, blank = false, hop = 0, shake = 0, faceDy = 0, snow, blush, breathe = true, shadow = 0.3, children }: {
  width: number; expr?: Expression; hair?: HairStyle | null; colors?: TuftColors; blank?: boolean;
  hop?: number; shake?: number;
  /** 얼굴을 아래로 내릴 때 (거품이 머리를 덮는 화면), 원본 좌표 */
  faceDy?: number;
  snow?: boolean; blush?: boolean; breathe?: boolean; shadow?: number; children?: ReactNode;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const reduce = useReduceMotion();
  const k = width / BODY_W;
  const height = BODY_H * k;
  const [dark] = useState(() => new Animated.Value(blank ? 0 : 1));
  const [grow] = useState(() => [0, 1, 2].map(() => new Animated.Value(hair ? 1 : 0)));
  const [breath] = useState(() => new Animated.Value(0));
  const [squash] = useState(() => new Animated.Value(0));
  const [tilt] = useState(() => new Animated.Value(0));
  const [closed, setClosed] = useState(false);
  const firstHop = useRef(hop);
  const firstShake = useRef(shake);
  const lastHair = useRef(hair);

  useEffect(() => {
    if (reduce == null) return;
    const to = blank ? 0 : 1;
    if (reduce) { dark.setValue(to); return; }
    Animated.timing(dark, { toValue: to, duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }).start();
  }, [blank, reduce, dark]);

  useEffect(() => {
    if (reduce == null || lastHair.current === hair) return;
    const had = lastHair.current;
    lastHair.current = hair;
    const to = hair ? 1 : 0;
    if (reduce) { grow.forEach((g) => g.setValue(to)); return; }
    if (hair) grow.forEach((g) => g.setValue(had ? 0.6 : 0));
    const a = Animated.stagger(90, grow.map((g) => Animated.spring(g, { toValue: to, friction: 4, tension: 70, useNativeDriver: true })));
    a.start();
    return () => { a.stop(); grow.forEach((g) => g.setValue(to)); };
  }, [hair, reduce, grow]);

  useEffect(() => {
    if (firstHop.current === hop || reduce !== false) return;
    firstHop.current = -1;
    squash.setValue(0);
    Animated.sequence([
      Animated.timing(squash, { toValue: -1, duration: 90, useNativeDriver: true }),
      Animated.timing(squash, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(squash, { toValue: -0.5, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.spring(squash, { toValue: 0, friction: 4, tension: 120, useNativeDriver: true }),
    ]).start();
  }, [hop, reduce, squash]);

  useEffect(() => {
    if (firstShake.current === shake || reduce !== false) return;
    firstShake.current = -1;
    tilt.setValue(0);
    Animated.sequence([-1, 1, -0.7, 0.7, 0].map((v) => Animated.timing(tilt, { toValue: v, duration: 150, useNativeDriver: true }))).start();
  }, [shake, reduce, tilt]);

  useEffect(() => {
    if (!breathe || reduce !== false) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(breath, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(breath, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [breathe, reduce, breath]);

  // 뜬 눈이 있는 표정이면 3~5초마다 한 번 깜빡
  const canBlink = reduce === false && breathe && FACES[expr].eyes.length > 0;
  useEffect(() => {
    if (!canBlink) return;
    let t: ReturnType<typeof setTimeout>;
    const next = () => {
      t = setTimeout(() => {
        setClosed(true);
        t = setTimeout(() => { setClosed(false); next(); }, 140);
      }, 3000 + Math.random() * 2000);
    };
    next();
    return () => { clearTimeout(t); setClosed(false); };
  }, [canBlink, expr]);

  // 숨쉬기는 바닥을 붙인 채 몸만 살짝 늘었다 줄었다
  const scaleX = useMemo(() => Animated.add(
    squash.interpolate({ inputRange: [-1, 0, 1], outputRange: [1.07, 1, 0.95] }),
    breath.interpolate({ inputRange: [0, 1], outputRange: [0, -0.006] }),
  ), [squash, breath]);
  const scaleY = useMemo(() => Animated.add(
    squash.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.9, 1, 1.07] }),
    breath.interpolate({ inputRange: [0, 1], outputRange: [0, 0.014] }),
  ), [squash, breath]);
  const jump = squash.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 0, -height * 0.16] });
  const rotate = tilt.interpolate({ inputRange: [-1, 1], outputRange: ['-4deg', '4deg'] });
  const sways = useMemo(() => [-2.5, 1.2, 2.5].map((d) => breath.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${d}deg`] })), [breath]);
  const light = dark.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const frame = { position: 'absolute' as const, left: (width - VB.w * k) / 2, top: VB.y * k, width: VB.w * k, height: VB.h * k };
  const style = hair ?? 'up';

  return (
    <View style={{ width, height }} pointerEvents="none" accessible={false}>
      {shadow > 0 && (
        <Svg style={{ position: 'absolute', left: -width * 0.1, top: height - width * 0.05 - 4, width: width * 1.2, height: width * 0.1 + 6 }} viewBox="0 0 100 10" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id={`${uid}s`} cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0" stopColor="#3A2A80" stopOpacity={shadow} />
              <Stop offset="0.35" stopColor="#3A2A80" stopOpacity={shadow * 0.72} />
              <Stop offset="0.7" stopColor="#3A2A80" stopOpacity={shadow * 0.2} />
              <Stop offset="1" stopColor="#3A2A80" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={50} cy={5} rx={50} ry={5} fill={`url(#${uid}s)`} />
        </Svg>
      )}
      <Animated.View style={[frame, { transformOrigin: [FLOOR[0], FLOOR[1], 0], transform: [{ translateY: jump }, { rotate }, { scaleX }, { scaleY }] }]}>
        {TUFTS[style].map((d, i) => d && (
          <Animated.View key={i} style={[StyleSheet.absoluteFill, {
            transformOrigin: [ROOT[0], ROOT[1], 0], opacity: grow[i].interpolate({ inputRange: [0, 0.1], outputRange: [0, 1], extrapolate: 'clamp' }),
            transform: [{ rotate: sways[i] }, { scale: grow[i] }],
          }]}>
            <Svg viewBox={VIEWBOX} width="100%" height="100%"><Path d={d} fill={colors[i]} /></Svg>
          </Animated.View>
        ))}
        {/* 까만 몸 위에 하얀 몸을 겹쳐 두고, 첫 촬영 뒤 하얀 쪽을 걷어 낸다 */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: dark.interpolate({ inputRange: [0, 0.02, 1], outputRange: [0, 1, 1] }) }]}>
          <Svg viewBox={VIEWBOX} width="100%" height="100%">
            <Defs>
              <LinearGradient id={`${uid}b`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#24212C" /><Stop offset="0.62" stopColor="#131118" /><Stop offset="1" stopColor="#131118" /></LinearGradient>
            </Defs>
            <Path d={BODY} fill={`url(#${uid}b)`} />
          </Svg>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: light }]}>
          <Svg viewBox={VIEWBOX} width="100%" height="100%">
            <Defs>
              <LinearGradient id={`${uid}w`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFFFFF" /><Stop offset="0.62" stopColor="#F6F3FF" /><Stop offset="1" stopColor="#E7E0FC" /></LinearGradient>
            </Defs>
            <Path d={BODY} fill={`url(#${uid}w)`} />
            <Face expr={expr} ink={INK_FACE} closed={closed} dy={faceDy + (snow ? 44 : 0)} />
          </Svg>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: dark }]}>
          <Svg viewBox={VIEWBOX} width="100%" height="100%">
            {blush && <G fill="#FF8FB1">{blushX(expr).map((x) => <Ellipse key={x} cx={x} cy={562} rx={60} ry={36} />)}</G>}
            <Face expr={expr} ink="#FFFFFF" closed={closed} dy={faceDy + (snow ? 44 : 0)} />
            {snow && <Path d={SNOW_CAP} fill="#FFFFFF" />}
          </Svg>
        </Animated.View>
        {hair === 'droop' && (
          <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: [ROOT[0], ROOT[1], 0], transform: [{ scaleY: grow[1] }] }]}>
            <Svg viewBox={VIEWBOX} width="100%" height="100%">
              <Path d={FRINGE} fill={colors[1]} />
              <Path d={FRINGE_SHINE} stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={22} strokeLinecap="round" fill="none" />
            </Svg>
          </Animated.View>
        )}
        {children}
      </Animated.View>
    </View>
  );
}
