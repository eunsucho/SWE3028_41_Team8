import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Doppel } from '@/components/Doppel';
import { BODY_H, BODY_W, PINK, SKY, strand, VIOLET, YELLOW } from '@/components/doppel/shapes';
import { Gradient, useStageWidth } from '@/components/onboarding/kit';
import { Text } from '@/components/ui';
import { scoreSteps, type ScoreStep } from '@/domain/firstTrial';
import { DISPLAY_SYMPTOM, SCORE_MAX, SCORE_MIN, symptomScore, type DisplayKey, type DisplayScores } from '@/domain/symptoms';
import { color, palette } from '@/theme/tokens';

// 왼쪽부터 놓는 순서
const ORDER: DisplayKey[] = ['bump', 'flake', 'oil', 'redness', 'hair', 'dandruff'];
// 유형별 두플갱어 머리색(HAIR_OF)과 같다. 섞인 색이던 뾰루지·탈모만 앱 색에서 안 겹치는 것으로
const COLOR: Record<DisplayKey, string> = { oil: YELLOW, redness: PINK, flake: VIOLET, dandruff: SKY, bump: color.severity[2], hair: palette.ink };
const SKY_BG = ['#CFC4F8', '#F1EDFE'] as const;

// 두플갱어 원본 좌표: 가닥들이 퍼져 나오는 점, 머리 끝까지 거리, 싹 길이, 점수 만점일 때 더 자라는 길이
const HUB = 640;
const ROOT = 560;
const BUD = 160;
const GROW = 650;
const TIP = 106;
const FAN_DEG = 20.5;

const FIRST_MS = 2000;
const LINE_MS = 2300;
const LONG_MS = 3600;

/** 가닥 하나. 다 자란 모양을 몸 뒤에 숨겨 두고 점수만큼 밖으로 밀어낸다 (끝의 둥근 모양이 안 찌그러진다) */
function Strand({ index, score, fill, label, k, sprouted, shown }: {
  index: number; score: number; fill: string; label: string; k: number; sprouted: boolean; shown: boolean;
}) {
  const [bud] = useState(() => new Animated.Value(0));
  const [grow] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (sprouted) Animated.spring(bud, { toValue: 1, friction: 6, tension: 80, delay: Math.abs(index - 2.5) * 90, useNativeDriver: true }).start();
  }, [sprouted, bud, index]);
  useEffect(() => {
    if (!shown) return;
    Animated.parallel([
      Animated.spring(grow, { toValue: 1, friction: 5, tension: 45, useNativeDriver: true }),
      Animated.timing(fade, { toValue: 1, duration: 420, delay: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [shown, grow, fade]);

  const more = (GROW * (score - SCORE_MIN)) / (SCORE_MAX - SCORE_MIN);
  const len = (BUD + more) * k;
  const deg = (index - 2.5) * FAN_DEG;
  const rad = (deg * Math.PI) / 180;
  const far = (ROOT + BUD + more + (Math.abs(index - 2.5) < 1 ? 250 : 265)) * k;
  const w = TIP * 2 * k;
  // 튕길 때 뿌리가 드러나지 않게 안쪽으로 조금 더 길게
  const h = len + 140 * k;
  const out = Animated.add(bud.interpolate({ inputRange: [0, 1], outputRange: [len, len - BUD * k] }), grow.interpolate({ inputRange: [0, 1], outputRange: [0, -more * k] }));
  return (
    <>
      <View pointerEvents="none" style={{ position: 'absolute', left: -w / 2, top: -ROOT * k - len, width: w, height: h, transformOrigin: [w / 2, ROOT * k + len, 0], transform: [{ rotate: `${deg}deg` }] }}>
        <Animated.View style={{ width: w, height: h, transform: [{ translateY: out }] }}>
          <Svg width={w} height={h} viewBox={`${-TIP} 0 ${TIP * 2} ${h / k}`}><Path d={strand(h / k, 60, TIP)} fill={fill} /></Svg>
        </Animated.View>
      </View>
      <Animated.View accessible accessibilityLabel={`${label} ${score}점`} style={[s.label, { left: Math.sin(rad) * far - 32, top: -Math.cos(rad) * far - 20, opacity: fade }]}>
        <Text style={s.name}>{label}</Text>
        <Text style={s.score}>{score}</Text>
      </Animated.View>
    </>
  );
}

function Line({ step }: { step: ScoreStep }) {
  const [a] = useState(() => new Animated.Value(0));
  useEffect(() => { Animated.timing(a, { toValue: 1, duration: 480, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [a]);
  return (
    <Animated.View accessibilityLiveRegion="polite" style={{ alignItems: 'center', opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
      <Text style={s.line}>{step.text}</Text>
      {step.sub && <Text style={s.sub}>{step.sub}</Text>}
    </Animated.View>
  );
}

/**
 * 첫 결과 공개 (12/4): 두플갱어 머리에 여섯 가닥이 점수만큼 자란다. 길수록 좋은 점수.
 * 좋은 것부터 한마디씩 저절로 넘어가고, 누르면 바로 다음 말. 끝나면 onDone(두피 유형 장면).
 */
export function HairScores({ deg, onDone }: { deg: DisplayScores; onDone: () => void }) {
  const width = useStageWidth();
  const insets = useSafeAreaInsets();
  const [steps] = useState(() => scoreSteps(deg));
  const [i, setI] = useState(0);
  const step = steps[Math.min(i, steps.length - 1)];
  useEffect(() => {
    const t = setTimeout(() => (i + 1 < steps.length ? setI(i + 1) : onDone()), i === 0 ? FIRST_MS : steps[i].sub || i === steps.length - 1 ? LONG_MS : LINE_MS);
    return () => clearTimeout(t);
  }, [i, steps, onDone]);

  const body = Math.min(width * 0.45, 190);
  const k = body / BODY_W;
  const shown = new Set(steps.slice(0, i + 1).flatMap((x) => x.keys));
  return (
    <Pressable style={{ flex: 1 }} onPress={() => (i + 1 < steps.length ? setI(i + 1) : onDone())} accessibilityRole="button" accessibilityLabel="다음">
      <Gradient colors={SKY_BG} />
      <View style={[s.stage, { paddingTop: insets.top }]}>
        <View style={{ width: body, height: BODY_H * k, marginTop: 190 }}>
          <View style={{ position: 'absolute', left: body / 2, top: HUB * k }}>
            {ORDER.map((key, n) => deg[key] != null && (
              <Strand key={key} index={n} k={k} score={symptomScore(deg[key])} fill={COLOR[key]} label={DISPLAY_SYMPTOM[key].label} sprouted shown={shown.has(key)} />
            ))}
          </View>
          <Doppel width={body} blank expr={step.expr} shadow={0.36} />
        </View>
        <View style={s.words}><Line key={i} step={step} /></View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  words: { minHeight: 130, paddingTop: 48, paddingHorizontal: 20, alignItems: 'center' },
  line: { fontSize: 21, lineHeight: 31, fontWeight: '600', letterSpacing: -0.5, color: palette.ink, textAlign: 'center' },
  sub: { marginTop: 6, fontSize: 15, lineHeight: 23, fontWeight: '500', letterSpacing: -0.3, color: palette.ink, textAlign: 'center' },
  label: { position: 'absolute', width: 64, alignItems: 'center' },
  name: { fontSize: 13, lineHeight: 18, fontWeight: '500', letterSpacing: -0.3, color: palette.ink },
  score: { fontSize: 18, lineHeight: 22, fontWeight: '800', letterSpacing: -0.5, color: palette.ink },
});
