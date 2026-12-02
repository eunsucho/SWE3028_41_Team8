import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, View } from 'react-native';
import Svg, { Ellipse, G, Path } from 'react-native-svg';

import { useReduceMotion } from '@/components/FriendCharacter';

// 얼굴을 지운 몸통 + 흰 머리카락 한 가닥(유형 색을 tintColor로). 눈·입은 아래 SVG로 따로 그려 표정을 바꾼다 (12/3)
const BODY = require('../../assets/char/body_noface.png');
const TUFT = require('../../assets/char/tuft.png');

export type Expression = 'calm' | 'open' | 'wink' | 'happy' | 'worry' | 'wonder';

const ANGLES = [-34, 0, 34];
const GRAY_BODY = '#D9D5E3';
const GRAY_FACE = '#8E879E';

/** 1600×1600 그림 좌표 기준 눈·입 (원래 몸통 그림의 얼굴 자리) */
function Face({ expr, ink }: { expr: Expression; ink: string }) {
  const closedL = 'M495 1095 Q575 1175 655 1095';
  const closedR = 'M942 1095 Q1022 1175 1102 1095';
  const happyL = 'M495 1135 Q575 1055 655 1135';
  const happyR = 'M942 1135 Q1022 1055 1102 1135';
  const smile = 'M720 1190 Q800 1262 880 1190';
  const eye = (cx: number) => <Ellipse cx={cx} cy={1110} rx={40} ry={52} fill={ink} />;
  return (
    <Svg viewBox="0 0 1600 1600" width="100%" height="100%" style={{ position: 'absolute' }}>
      <G fill="none" stroke={ink} strokeWidth={40} strokeLinecap="round">
        {expr === 'calm' && <><Path d={closedL} /><Path d={closedR} /><Path d={smile} /></>}
        {expr === 'open' && <>{eye(575)}{eye(1022)}<Path d={smile} /></>}
        {expr === 'wink' && <>{eye(575)}<Path d={happyR} /><Path d={smile} /></>}
        {expr === 'happy' && <><Path d={happyL} /><Path d={happyR} /><Path d="M710 1180 Q800 1290 890 1180" /></>}
        {expr === 'wonder' && <>{eye(575)}{eye(1022)}<Ellipse cx={800} cy={1228} rx={34} ry={40} fill={ink} stroke="none" /></>}
        {expr === 'worry' && <>{eye(575)}{eye(1022)}<Path d="M480 1035 L630 975 M1120 1035 L970 975" /><Path d="M740 1240 Q800 1195 860 1240" /></>}
      </G>
    </Svg>
  );
}

/**
 * 두플갱어 (12/3). 바깥에서 표정·머리카락 길이·색·회색 여부를 정하고, 숫자 키를 바꾸면 한 번씩 움직인다.
 * - gray: 머리카락 없는 회색 클론 (첫 촬영 전). false로 바뀌면 몸이 천천히 진해진다
 * - tuft: 머리카락 길이 0~1(넘어도 됨). 바뀔 때 통 튀며 자란다
 * - hop / shake: 값이 바뀔 때마다 한 번 (통 튀기 / 갸웃갸웃)
 * - blink: 눈을 뜬 표정일 때 가끔 깜빡인다
 * '동작 줄이기'가 켜져 있으면 마지막 모습만 보여 준다.
 */
export function Doppel({ size, colors, expr = 'calm', gray = false, tuft = 1, hop = 0, shake = 0, breathe = true, blink = true }: {
  size: number; colors: readonly [string, string, string] | string[]; expr?: Expression; gray?: boolean; tuft?: number;
  hop?: number; shake?: number; breathe?: boolean; blink?: boolean;
}) {
  const reduce = useReduceMotion();
  const [ink] = useState(() => new Animated.Value(gray ? 0 : 1));
  const [grow] = useState(() => new Animated.Value(tuft));
  const [breath] = useState(() => new Animated.Value(0));
  const [squash] = useState(() => new Animated.Value(0));
  const [tilt] = useState(() => new Animated.Value(0));
  const [blinking, setBlinking] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (reduce == null) return;
    const to = gray ? 0 : 1;
    if (reduce) { ink.setValue(to); return; }
    Animated.timing(ink, { toValue: to, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }).start();
  }, [gray, reduce, ink]);

  useEffect(() => {
    if (reduce == null) return;
    if (reduce) { grow.setValue(tuft); return; }
    Animated.spring(grow, { toValue: tuft, friction: 4, tension: 70, useNativeDriver: true }).start();
  }, [tuft, reduce, grow]);

  useEffect(() => {
    if (first.current || reduce !== false) return;
    squash.setValue(0);
    Animated.sequence([
      Animated.timing(squash, { toValue: -1, duration: 90, useNativeDriver: true }),
      Animated.timing(squash, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(squash, { toValue: -0.5, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.spring(squash, { toValue: 0, friction: 4, tension: 120, useNativeDriver: true }),
    ]).start();
  }, [hop, reduce, squash]);

  useEffect(() => {
    if (first.current || reduce !== false) return;
    tilt.setValue(0);
    Animated.sequence([-1, 1, -0.7, 0.7, 0].map((v) => Animated.timing(tilt, { toValue: v, duration: 160, useNativeDriver: true }))).start();
  }, [shake, reduce, tilt]);

  useEffect(() => { first.current = false; }, []);

  useEffect(() => {
    if (!breathe || reduce !== false) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(breath, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(breath, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [breathe, reduce, breath]);

  // 눈을 뜬 표정일 때 3~5초마다 한 번 깜빡
  useEffect(() => {
    if (!blink || reduce !== false || (expr !== 'open' && expr !== 'worry' && expr !== 'wonder')) return;
    let t: ReturnType<typeof setTimeout>;
    let alive = true;
    const next = () => {
      t = setTimeout(() => {
        if (!alive) return;
        setBlinking(true);
        t = setTimeout(() => { if (alive) { setBlinking(false); next(); } }, 140);
      }, 3000 + Math.random() * 2000);
    };
    next();
    return () => { alive = false; clearTimeout(t); };
  }, [blink, reduce, expr]);

  const shown: Expression = blinking ? 'calm' : expr;
  const lift = breath.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.012] });
  const scaleX = squash.interpolate({ inputRange: [-1, 0, 1], outputRange: [1.08, 1, 0.94] });
  const scaleY = squash.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.9, 1, 1.08] });
  const jump = squash.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 0, -size * 0.09] });
  const rotate = tilt.interpolate({ inputRange: [-1, 1], outputRange: ['-5deg', '5deg'] });
  const sways = useMemo(() => ANGLES.map((a, i) => breath.interpolate({ inputRange: [0, 1], outputRange: [`${a}deg`, `${a + (i === 1 ? 2 : i === 0 ? -3 : 3)}deg`] })), [breath]);
  const grayOpacity = ink.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

  return (
    <Animated.View style={{ width: size, height: size, transform: [{ translateY: Animated.add(lift, jump) }, { rotate }] }}>
      <Animated.View style={{ position: 'absolute', width: size, height: size, transform: [{ translateY: size / 2 }, { scaleX }, { scaleY }, { translateY: -size / 2 }] }}>
        {ANGLES.map((a, i) => (
          <Animated.View key={a} pointerEvents="none" style={{ position: 'absolute', width: size, height: size, transform: [{ rotate: sways[i] }] }}>
            <Animated.Image source={TUFT} resizeMode="contain" style={{
              width: size, height: size, tintColor: colors[i],
              opacity: grow.interpolate({ inputRange: [0, 0.15], outputRange: [0, 1], extrapolate: 'clamp' }),
              transform: [
                { translateY: grow.interpolate({ inputRange: [0, 1], outputRange: [size * 0.16, 0] }) },
                { scaleY: grow.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
              ],
            }} />
          </Animated.View>
        ))}
        <View style={{ position: 'absolute', width: size, height: size }}>
          <Image source={BODY} resizeMode="contain" style={{ width: size, height: size }} />
          <Animated.Image source={BODY} resizeMode="contain" style={{ position: 'absolute', width: size, height: size, tintColor: GRAY_BODY, opacity: grayOpacity }} />
          <Animated.View style={{ position: 'absolute', width: size, height: size, opacity: ink }}><Face expr={shown} ink="#FFFFFF" /></Animated.View>
          <Animated.View style={{ position: 'absolute', width: size, height: size, opacity: grayOpacity }}><Face expr={shown} ink={GRAY_FACE} /></Animated.View>
        </View>
      </Animated.View>
    </Animated.View>
  );
}
