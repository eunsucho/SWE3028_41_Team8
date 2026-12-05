import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';

import { Doppel, type Expression } from '@/components/Doppel';
import { HAIR_OF } from '@/components/doppel/shapes';
import { useReduceMotion } from '@/components/FriendCharacter';
import { Text } from '@/components/ui';
import type { ScalpType } from '@/domain/scalpType';
import { soft } from '@/theme/tokens';

const LINES = ['내 두피를 알아가는 기록', '눈으로는 못 보던 두피의 기록', '샴푸를 바꾼 날부터의 기록'];
const LINE_MS = 3000;

/** 로고 아래 한 줄. 세 문장이 돌아가며 바뀐다 ('동작 줄이기'면 움직임 없이 글자만) */
export function HelloLine() {
  const reduce = useReduceMotion();
  const [i, setI] = useState(0);
  const [fade] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduce == null) return;
    const to = (toValue: number, done?: () => void) => Animated.timing(fade, { toValue, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => finished && done?.());
    const next = () => setI((v) => (v + 1) % LINES.length);
    const t = setInterval(() => (reduce ? next() : to(0, () => { next(); to(1); })), LINE_MS);
    return () => { clearInterval(t); fade.stopAnimation(); fade.setValue(1); };
  }, [reduce, fade]);
  return (
    <Animated.View style={{ opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
      <Text style={{ fontSize: 17, lineHeight: 24, fontWeight: '500', color: soft.sub, textAlign: 'center' }}>{LINES[i]}</Text>
    </Animated.View>
  );
}

/** 머리카락이 났는지와 지금 찡긋하는 차례 */
function useHello(count: number, every: number) {
  const reduce = useReduceMotion();
  const [grown, setGrown] = useState(0);
  const [wink, setWink] = useState(-1);
  const [turns, setTurns] = useState(0);
  useEffect(() => {
    if (reduce !== false) return;
    if (grown < count) {
      const t = setTimeout(() => setGrown((v) => v + 1), grown ? 180 : 450);
      return () => clearTimeout(t);
    }
    let k = 0;
    let off: ReturnType<typeof setTimeout>;
    const t = setInterval(() => {
      setWink(k % count);
      k += 1;
      setTurns(k);
      off = setTimeout(() => setWink(-1), 900);
    }, every);
    return () => { clearInterval(t); clearTimeout(off); };
  }, [reduce, grown, count, every]);
  return { grown: reduce ? count : grown, wink, turns };
}

// [유형, 표정, 왼쪽, 바닥, 너비]: 390×236 상자 기준. 몸이 모두 까매서 서로 겹치지 않게 둔다 (머리카락만 뒤 친구에 닿는다)
const CROWD: [ScalpType, Expression, number, number, number][] = [
  ['sensitive', 'calm', 80, 106, 100], ['dandruff', 'up', 210, 106, 100],
  ['oily', 'side', 12, 220, 102], ['normal', 'hello', 121, 236, 148], ['dry', 'calm', 276, 220, 102],
];
// 나고 찡긋하는 차례: 가운데부터
const ORDER = [3, 0, 4, 1, 2];

/** 첫 화면 두플갱어 여러 마리: 두피 유형마다 머리색이 다르다. 가운데부터 머리카락이 나고 돌아가며 찡긋 */
export function HelloCrowd({ width }: { width: number }) {
  const k = Math.min(width, 420) / 390;
  const { grown, wink, turns } = useHello(CROWD.length, 1700);
  const [hops, setHops] = useState(() => CROWD.map(() => 0));
  return (
    <View style={{ width: 390 * k, height: 236 * k }}>
      {CROWD.map(([type, expr, x, floor, w], i) => {
        const turn = ORDER.indexOf(i);
        const on = grown > turn;
        return (
          <Pressable key={type} style={{ position: 'absolute', left: x * k, bottom: (236 - floor) * k }} accessibilityLabel="두플갱어"
            onPress={() => setHops((h) => h.map((v, j) => (j === i ? v + 1 : v)))}>
            <Doppel width={w * k} expr={wink === turn ? 'wink' : expr} hair={on ? HAIR_OF[type].style : null} colors={HAIR_OF[type].colors}
              hop={hops[i] + (on ? 1 : 0) + Math.floor((turns + CROWD.length - 1 - turn) / CROWD.length)} snow={type === 'dandruff'} blush={type === 'sensitive'} shadow={0.2} />
          </Pressable>
        );
      })}
    </View>
  );
}
