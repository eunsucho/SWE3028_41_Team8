import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, View, Platform } from 'react-native';

import { CHARACTER_OF } from '@/domain/symptoms';
import type { ScalpType } from '@/domain/scalpType';

// 몸통(머리카락 없음)과 흰 머리카락 한 가닥. 가닥은 tintColor로 유형 색을 입힌다 (SpotCharacter와 같은 그림)
const BODY = require('../../assets/char/body.png');
const TUFT = require('../../assets/char/tuft.png');

/** 캐릭터 그림(assets/char/*.png)에서 뽑은 세 가닥 색 (왼쪽, 가운데, 오른쪽) */
const TUFTS_OF_CHAR: Record<string, [string, string, string]> = {
  normal: ['#6A4DE4', '#FECE00', '#FC8DAE'],
  oily: ['#FDCC00', '#FDCC00', '#FDCC00'],
  dry: ['#6A4DE4', '#6A4DE4', '#6A4DE4'],
  sensitive: ['#FD8EAF', '#FD8EAF', '#FD8EAF'],
  dandruff: ['#6DBFF2', '#6DBFF2', '#6DBFF2'],
  seborrheic: ['#FDCC00', '#FE8FB1', '#FDCC00'],
  dry_oily: ['#FDCC00', '#6B4EE6', '#FDCC00'],
  dandruff_sensitive: ['#FD8EAF', '#6EC1F5', '#FD8EAF'],
};
/** 로그인에서 돌아가며 보여 줄 색 묶음 (어떤 친구가 될까?) */
export const FRIEND_CYCLE = ['normal', 'oily', 'sensitive', 'dandruff', 'dry', 'seborrheic'].map((k) => TUFTS_OF_CHAR[k]);

export function tuftsOf(type: ScalpType | null | undefined): [string, string, string] {
  return TUFTS_OF_CHAR[CHARACTER_OF[type ?? 'normal']] ?? TUFTS_OF_CHAR.normal;
}

const ANGLES = [-34, 0, 34];
const ease = Easing.inOut(Easing.sin);

/** 기기의 '동작 줄이기' 설정 (켜져 있으면 움직임 없이 마지막 모습만) */
export function useReduceMotion(): boolean | null {
  const [reduce, setReduce] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    // 개발용 웹 미리보기는 PC 설정과 상관없이 움직임을 보여 준다 (배포한 웹·앱은 설정을 따른다)
    const read = __DEV__ && Platform.OS === 'web' ? Promise.resolve(false) : AccessibilityInfo.isReduceMotionEnabled();
    read.catch(() => false).then((r) => alive && setReduce(r));
    return () => {
      alive = false;
    };
  }, []);
  return reduce;
}

/**
 * 머리카락이 자라나는 캐릭터.
 * - colors: 세 가닥 색. 바뀌면 가닥이 쏙 들어갔다가 새 색으로 다시 자란다 (로그인의 색 돌리기)
 * - silhouette: 처음엔 회색 실루엣으로 시작해 몸이 진해지고 가닥이 하나씩 돋는다 (첫 결과의 친구 등장)
 * - breathe: 다 자란 뒤 천천히 숨 쉬고 가닥이 살랑인다
 */
export function FriendCharacter({ colors, size, silhouette = false, bald = false, breathe = true, delay = 0, onGrown }: {
  colors: [string, string, string]; size: number; silhouette?: boolean;
  /** 회색 실루엣 그대로 두기 (머리카락 없음, 안내 화면) */
  bald?: boolean;
  breathe?: boolean; delay?: number; onGrown?: () => void;
}) {
  const reduce = useReduceMotion();
  const grows = useMemo(() => ANGLES.map(() => new Animated.Value(0)), []);
  const [ink] = useState(() => new Animated.Value(silhouette ? 0 : 1));
  const [breath] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(colors);
  const key = colors.join();

  useEffect(() => {
    if (reduce == null || bald) return;
    if (reduce) {
      grows.forEach((g) => g.setValue(1));
      ink.setValue(1);
      onGrown?.();
      return;
    }
    // 가닥을 거둬들이고 → 색 바꾸고 → 하나씩 자라기
    const shrink = Animated.parallel(grows.map((g) => Animated.timing(g, { toValue: 0, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: true })));
    const growAll = Animated.stagger(140, [1, 0, 2].map((i) => Animated.spring(grows[i], { toValue: 1, friction: 4, tension: 60, useNativeDriver: true })));
    const darken = silhouette ? Animated.timing(ink, { toValue: 1, duration: 700, easing: ease, useNativeDriver: true }) : Animated.delay(0);
    const anim = Animated.sequence([
      Animated.delay(delay),
      shrink,
      Animated.delay(60),
      darken,
    ]);
    let alive = true;
    anim.start(({ finished }) => {
      if (!finished || !alive) return;
      setShown(colors);
      growAll.start(({ finished: f }) => f && alive && onGrown?.());
    });
    return () => {
      alive = false;
      anim.stop();
      growAll.stop();
    };
    // colors 내용이 바뀔 때만 다시 (key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reduce, bald]);

  useEffect(() => {
    if (!breathe || reduce !== false) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(breath, { toValue: 1, duration: 1800, easing: ease, useNativeDriver: true }),
      Animated.timing(breath, { toValue: 0, duration: 1800, easing: ease, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [breathe, reduce, breath]);

  const lift = breath.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.012] });
  return (
    <Animated.View style={{ width: size, height: size, transform: [{ translateY: lift }] }}>
      {ANGLES.map((a, i) => {
        const sway = breath.interpolate({ inputRange: [0, 1], outputRange: [`${a}deg`, `${a + (i === 1 ? 2 : i === 0 ? -3 : 3)}deg`] });
        return (
          <Animated.View key={a} pointerEvents="none"
            style={{ position: 'absolute', width: size, height: size, transform: [{ rotate: sway }] }}>
            <Animated.Image source={TUFT} resizeMode="contain"
              style={{
                width: size, height: size, tintColor: (reduce ? colors : shown)[i], opacity: grows[i],
                // 뿌리(머리 위)에서 위로 자라나도록 아래로 밀었다가 제자리로
                transform: [
                  { translateY: grows[i].interpolate({ inputRange: [0, 1], outputRange: [size * 0.16, 0] }) },
                  { scaleY: grows[i].interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                ],
              }} />
          </Animated.View>
        );
      })}
      <View style={{ position: 'absolute', width: size, height: size }}>
        <Image source={BODY} resizeMode="contain" style={{ width: size, height: size, tintColor: '#C9C4D6' }} />
        <Animated.Image source={BODY} resizeMode="contain" style={{ position: 'absolute', width: size, height: size, opacity: ink }} />
      </View>
    </Animated.View>
  );
}
