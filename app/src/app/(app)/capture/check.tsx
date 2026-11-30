import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, View, type DimensionValue } from 'react-native';

import { checkScalpOnDevice } from '@/analysis';
import { markKeptAnyway } from '@/capture/scalpCheck';
import { isCaptureMode, spotShots } from '@/capture/spots';
import { Button, NavBar, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { color, palette, radius, space } from '@/theme/tokens';

/**
 * 촬영 직후 두피 판정 (감은 시간·습관을 묻기 전). 두피 판정 헤드가 두피가 아니라고 하면 다시 찍기를 권하고,
 * 그래도 이 사진을 쓰고 싶으면 "이 사진으로 선택"으로 넘어간다 (본 분석에서도 다시 막지 않는다).
 * 판정을 못 하는 경우(모델 오류 등)는 막지 않고 그냥 넘어간다 — 분석 단계에서 다시 알려 준다.
 */
export default function Check() {
  const { uri, mode: modeParam, spot: spotParam } = useLocalSearchParams<{ uri: string; mode?: string; spot?: string }>();
  const mode = isCaptureMode(modeParam) ? modeParam : 'quick';
  const spot = Number(spotParam) || 0;
  const [notScalp, setNotScalp] = useState(false);
  const started = useRef(false);

  /** 통과·"이 사진으로 선택" 뒤: 한 장 촬영이면 감은 시간·습관, 여러 자리면 다음 자리로 */
  const onward = (kept: boolean) => {
    if (!uri) return;
    if (kept) markKeptAnyway(uri);
    if (mode !== 'full') return router.replace({ pathname: '/capture/tags', params: { uri } });
    spotShots.set(spot, uri);
    router.replace({ pathname: '/capture/spot', params: { done: String(spot + 1) } });
  };

  useEffect(() => {
    if (!uri || started.current) return;
    started.current = true;
    checkScalpOnDevice(uri).then(
      (r) => {
        backend.track('scalp_precheck', { scalp: r.scalp, prob: r.prob == null ? null : Math.round(r.prob * 1000) / 1000 });
        if (r.scalp) onward(false);
        else setNotScalp(true);
      },
      () => onward(false), // 판정을 못 해도 막지 않는다
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uri]);

  const reshoot = () => router.replace({ pathname: '/capture/camera', params: { spot: String(spot), mode } });

  return (
    <Screen
      header={<NavBar title="" leading="back" onLeading={reshoot} />}
      footer={notScalp ? (
        <>
          <Button label="다시 찍기" icon="camera" onPress={reshoot} />
          {/* 박스 선 없이 글자만: 다시 찍기를 먼저 누르게 한다 */}
          <Button variant="ghost" label="이 사진으로 선택" onPress={() => onward(true)} />
        </>
      ) : <Bar w="100%" h={56} r={radius.full} />}>
      {notScalp ? (
        <View style={{ alignItems: 'center', gap: space.md, paddingTop: space.lg }}>
          {uri && (
            <Image source={{ uri }} style={{ width: 160, height: 160, borderRadius: 80, borderWidth: 3, borderColor: palette.violetSoft }} accessibilityLabel="방금 찍은 사진" />
          )}
          <Text variant="title1" style={{ textAlign: 'center' }}>두피가 잘 안 보여요</Text>
          <Text style={{ textAlign: 'center' }}>
            {'렌즈를 두피에 밀착시키고 배율을 돌려 선명하게 맞춘 뒤 다시 찍어 주세요.\n이 사진으로 보고 싶으면 그대로 선택할 수도 있어요.'}
          </Text>
        </View>
      ) : (
        // 두피를 확인하는 동안은 빙글빙글 대신 다음 화면(감은 시간·습관)의 뼈대를 미리 보여 준다
        <View style={{ gap: space.md }} accessible accessibilityLabel="두피를 확인하고 있어요">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            {uri ? (
              <Image source={{ uri }} style={{ width: 88, height: 88, borderRadius: 44, borderWidth: 3, borderColor: palette.violetSoft }} accessibilityIgnoresInvertColors />
            ) : <Bar w={88} h={88} r={44} />}
            <View style={{ flex: 1, gap: 8 }}>
              <Bar w="55%" h={20} />
              <Bar w="75%" h={16} />
            </View>
          </View>
          <Bar w="72%" h={26} />
          <Bar w="58%" h={16} />
          <Chips widths={[104, 76, 64, 92]} />
          <Bar w="62%" h={26} />
          <Bar w="80%" h={16} />
          <Chips widths={[60, 92, 84, 60, 60, 44, 84]} />
        </View>
      )}
    </Screen>
  );
}

/** 자리 잡는 회색 막대 (천천히 깜빡인다) */
function Bar({ w, h, r = 8 }: { w: DimensionValue; h: number; r?: number }) {
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <Animated.View style={{ width: w, height: h, borderRadius: r, backgroundColor: color.bg.muted, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }} />;
}

function Chips({ widths }: { widths: number[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
      {widths.map((w, i) => <Bar key={i} w={w} h={44} r={radius.full} />)}
    </View>
  );
}
