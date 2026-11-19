import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Pressable, type ImageStyle, type StyleProp } from 'react-native';

import type { ChangeType } from '@/data';
import { CHARACTER_OF } from '@/domain/symptoms';
import type { ScalpType } from '@/domain/scalpType';

// Figma에서 내보낸 그림. 배경은 투명.
const CHAR = {
  oily: require('../../assets/char/oily.png'),
  dry: require('../../assets/char/dry.png'),
  sensitive: require('../../assets/char/sensitive.png'),
  dandruff: require('../../assets/char/dandruff.png'),
  normal: require('../../assets/char/normal.png'),
  seborrheic: require('../../assets/char/seborrheic.png'),
  dry_oily: require('../../assets/char/dry_oily.png'),
  dandruff_sensitive: require('../../assets/char/dandruff_sensitive.png'),
} as const;

// 홈 모션용: 앱 아이콘 그림을 몸통과 머리카락 두 장으로 나눈 것 (모양은 원본 그대로)
const LAYERS = {
  oily: [require('../../assets/char/oily_body.png'), require('../../assets/char/oily_tufts.png')],
  dry: [require('../../assets/char/dry_body.png'), require('../../assets/char/dry_tufts.png')],
  sensitive: [require('../../assets/char/sensitive_body.png'), require('../../assets/char/sensitive_tufts.png')],
  dandruff: [require('../../assets/char/dandruff_body.png'), require('../../assets/char/dandruff_tufts.png')],
  normal: [require('../../assets/char/normal_body.png'), require('../../assets/char/normal_tufts.png')],
  seborrheic: [require('../../assets/char/seborrheic_body.png'), require('../../assets/char/seborrheic_tufts.png')],
  dry_oily: [require('../../assets/char/dry_oily_body.png'), require('../../assets/char/dry_oily_tufts.png')],
  dandruff_sensitive: [require('../../assets/char/dandruff_sensitive_body.png'), require('../../assets/char/dandruff_sensitive_tufts.png')],
} as const;

export const ILLUS = {
  shampoo: require('../../assets/illus/shampoo.png'),
  dryer: require('../../assets/illus/dryer.png'),
  dropper: require('../../assets/illus/dropper.png'),
  pharmacy: require('../../assets/illus/pharmacy.png'),
  stethoscope: require('../../assets/illus/stethoscope.png'),
} as const;

/** 해보기 종류별 그림: 샴푸 → 샴푸 병, 습관 → 드라이어, 제품 추가·기타 → 세럼 병 */
export const ILLUS_OF: Record<ChangeType, keyof typeof ILLUS> = {
  shampoo: 'shampoo',
  habit: 'dryer',
  add_product: 'dropper',
  custom: 'dropper',
};

export function Character({ type, size = 160, style }: { type: ScalpType | null | undefined; size?: number; style?: StyleProp<ImageStyle> }) {
  const key = CHARACTER_OF[type ?? 'normal'] as keyof typeof CHAR;
  return <Image source={CHAR[key]} style={[{ width: size, height: size }, style]} resizeMode="contain" accessibilityIgnoresInvertColors />;
}

export function Illustration({ name, size = 240, style }: { name: keyof typeof ILLUS; size?: number; style?: StyleProp<ImageStyle> }) {
  return <Image source={ILLUS[name]} style={[{ width: size, height: size }, style]} resizeMode="contain" accessibilityIgnoresInvertColors />;
}

const ease = Easing.inOut(Easing.sin);
const loopOf = (v: Animated.Value, steps: [number, number][]) =>
  Animated.loop(Animated.sequence(steps.map(([to, ms]) => Animated.timing(v, { toValue: to, duration: ms, easing: ease, useNativeDriver: true }))));

/**
 * 홈 캐릭터: 천천히 숨 쉬고(위아래로 살짝), 머리카락 세 올이 흔들린다. 누르면 통 튀어 오른다.
 * 기기에서 "동작 줄이기"를 켜면 움직이지 않는다.
 */
export function LivelyCharacter({ type, size = 220 }: { type: ScalpType | null | undefined; size?: number }) {
  const [body, tufts] = LAYERS[CHARACTER_OF[type ?? 'normal'] as keyof typeof LAYERS];
  const [breath] = useState(() => new Animated.Value(0));
  const [sway] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let loops: Animated.CompositeAnimation[] = [];
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (!alive || reduce) return;
      loops = [loopOf(breath, [[1, 1800], [0, 1800]]), loopOf(sway, [[1, 1400], [-1, 2800], [0, 1400]])];
      loops.forEach((l) => l.start());
    });
    return () => {
      alive = false;
      loops.forEach((l) => l.stop());
    };
  }, [breath, sway]);

  function poke() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    pop.setValue(0);
    Animated.sequence([
      Animated.timing(pop, { toValue: 1, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(pop, { toValue: 0, friction: 3, tension: 120, useNativeDriver: true }),
    ]).start();
  }

  const [whole, hair] = useMemo(() => [
    {
      transformOrigin: '50% 100%',
      transform: [
        { translateY: Animated.add(breath.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }), pop.interpolate({ inputRange: [0, 1], outputRange: [0, -14] })) },
        { scaleY: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.02] }) },
        { scaleX: pop.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] }) },
      ],
    },
    {
      // 머리카락 뿌리(정수리, 그림 높이의 46%)를 축으로 흔든다
      transformOrigin: '50% 46%',
      transform: [{ rotate: Animated.add(sway, pop.interpolate({ inputRange: [0, 1], outputRange: [0, 2] })).interpolate({ inputRange: [-1, 1], outputRange: ['-6deg', '6deg'] }) }],
    },
  ], [breath, sway, pop]);

  return (
    <Pressable onPress={poke} accessibilityRole="image" accessibilityLabel="두피로그 캐릭터">
      <Animated.View style={[{ width: size, height: size }, whole]}>
        <Animated.Image source={tufts} style={[{ position: 'absolute', width: size, height: size }, hair]} resizeMode="contain" />
        <Image source={body} style={{ position: 'absolute', width: size, height: size }} resizeMode="contain" />
      </Animated.View>
    </Pressable>
  );
}
