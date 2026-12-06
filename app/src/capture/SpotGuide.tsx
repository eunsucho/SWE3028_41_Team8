// 촬영 자리 그림들 (12/4 두플갱어 톤): 간편·정밀 고르기, 다섯 자리 줄, 지금 찍을 자리, 다 찍음.
// 머리 그림은 상세 탭 '자리별 분석'과 같은 그림(하얀 점 = 찍을 자리). 그림 파일은 spotArt.ts.
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { useReduceMotion } from '@/components/FriendCharacter';
import { GUTTER, Room, Stage, Title, TopBar, useStageWidth } from '@/components/onboarding/kit';
import { Button, Text } from '@/components/ui';
import { palette, soft, space } from '@/theme/tokens';
import { MyDoppel } from './MyDoppel';
import { SPOT_ART, SPOT_POINT } from './spotArt';
import { SPOTS, type CaptureMode, type SpotKey } from './spots';

const TILE = '#E6E0FD';
// 현미경 그림: 아래 끝이 렌즈
const SCOPE = { w: 31, h: 134 };

/** 연보라 바탕 위 머리 그림 한 칸 */
export function Head({ spot, size, radius }: { spot: SpotKey; size: number; radius: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden', backgroundColor: TILE, alignItems: 'center', justifyContent: 'center' }}>
      <Image source={SPOT_ART[spot]} style={{ width: size * 0.92, height: size * 0.92 }} accessibilityIgnoresInvertColors />
    </View>
  );
}

function Check({ size = 20 }: { size?: number }) {
  return <View style={[st.check, { width: size, height: size, borderRadius: size / 2 }]}><Icon name="check" size={size * 0.66} color="#FFFFFF" /></View>;
}

/** 자리 줄: 끝난 자리 ✓ · 지금 자리 검은 테두리 · 남은 자리 흐리게. 분석 화면에서는 찍은 자리만 */
export function SpotStrip({ current, spots = SPOTS, analyzing = false }: { current: number; spots?: typeof SPOTS; analyzing?: boolean }) {
  const size = Math.min(56, Math.floor((useStageWidth() - GUTTER * 2 - 32) / SPOTS.length));
  return (
    <View style={[st.strip, spots.length < 5 && { justifyContent: 'center', gap: 12 }]}>
      {spots.map((s, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <View key={s.key} style={{ alignItems: 'center', gap: 4 }} accessible accessibilityLabel={`${s.name}, ${analyzing ? (done ? '분석 끝' : now ? '분석 중' : '기다리는 중') : done ? '찍었어요' : now ? '지금 찍을 자리' : '남은 자리'}`}>
            <View style={[st.ring, now && { borderColor: palette.ink }]}>
              <View style={!done && !now && { opacity: 0.45 }}><Head spot={s.key} size={size - 8} radius={15} /></View>
              {done && <View style={st.corner}><Check /></View>}
            </View>
            <Text variant="caption" color={palette.ink} style={{ fontWeight: now ? '700' : '500' }}>{s.name}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** 지금 찍을 자리: 앞 자리 그림이 왼쪽으로 지나가고, 새 그림에 현미경이 내려와 닿는다 */
export function SpotStage({ spot, from }: { spot: SpotKey; from?: SpotKey }) {
  const width = useStageWidth() - GUTTER * 2;
  const reduce = useReduceMotion();
  const size = Math.min(width * 0.84, 290);
  const [pass] = useState(() => new Animated.Value(0));
  const [land] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce == null) return;
    if (reduce) { pass.setValue(1); land.setValue(1); return; }
    const a = Animated.sequence([
      Animated.delay(250),
      Animated.timing(pass, { toValue: 1, duration: 620, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.spring(land, { toValue: 1, friction: 7, tension: 60, useNativeDriver: true }),
    ]);
    a.start();
    return () => a.stop();
  }, [reduce, pass, land]);
  const { x, y, tilt } = SPOT_POINT[spot];
  const slide = (a: number, b: number) => ({ transform: [{ translateX: pass.interpolate({ inputRange: [0, 1], outputRange: [a, b] }) }] });
  const art = { width: size, height: size };
  return (
    <Room height={size + 34} floor={0} radius={34} style={{ marginHorizontal: GUTTER, boxShadow: soft.shadow }}>
      {from && <Animated.View style={[st.center, slide(0, -width)]}><Image source={SPOT_ART[from]} style={art} accessibilityIgnoresInvertColors /></Animated.View>}
      <Animated.View style={[st.center, slide(from ? width : 0, 0)]}>
        <View style={art}>
          <Image source={SPOT_ART[spot]} style={art} accessibilityIgnoresInvertColors accessibilityLabel={`${SPOTS.find((s) => s.key === spot)?.name} 자리 그림`} />
          {/* 렌즈 끝이 점에 닿게 놓고, 그 끝을 중심으로 기울인다 */}
          <Animated.View style={{ position: 'absolute', left: x * size - SCOPE.w / 2, top: y * size - SCOPE.h, width: SCOPE.w, height: SCOPE.h, transformOrigin: ['50%', '100%', 0],
            opacity: land.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }),
            transform: [{ rotate: `${tilt}deg` }, { translateY: land.interpolate({ inputRange: [0, 1], outputRange: [-46, 2] }) }] }}>
            <Image source={require('../../assets/onboarding/scope.png')} style={{ width: SCOPE.w, height: SCOPE.h }} resizeMode="contain" accessibilityIgnoresInvertColors />
          </Animated.View>
        </View>
      </Animated.View>
    </Room>
  );
}

/** 다 찍음: 다섯 자리 (3 + 2줄) 모두 ✓ */
export function SpotGrid() {
  const width = useStageWidth() - GUTTER * 2 - 32;
  const tile = Math.min(100, Math.floor((width - 20) / 3));
  const item = (s: (typeof SPOTS)[number]) => (
    <View key={s.key} style={{ width: tile, alignItems: 'center', gap: 6 }} accessible accessibilityLabel={`${s.name} 찍었어요`}>
      <View><Head spot={s.key} size={tile} radius={24} /><View style={st.corner}><Check size={24} /></View></View>
      <Text variant="label" style={{ fontWeight: '600' }}>{s.name}</Text>
    </View>
  );
  return (
    <View style={st.grid}>
      <View style={{ flexDirection: 'row', gap: 10 }}>{SPOTS.slice(0, 3).map(item)}</View>
      <View style={{ flexDirection: 'row', gap: 10 }}>{SPOTS.slice(3).map(item)}</View>
    </View>
  );
}

const MODE_LINES: Record<CaptureMode, string[]> = {
  quick: ['정수리 두피 상태를 볼 수 있어요', '지난 정수리 사진과 비교해요'],
  full: ['자리마다 두피 상태를 따로 볼 수 있어요', '간편 촬영한 날과도 비교해요'],
};
const AROUND: SpotKey[] = ['front', 'back', 'left', 'right'];

/**
 * 오늘 어떻게 찍을지 고르기. 촬영 화면(capture/camera.tsx)에 들어오면 먼저 나온다.
 * connected: 현미경이 꽂혀 있나 (USB를 못 쓰는 웹·iOS는 undefined → 줄을 숨긴다)
 */
export function CaptureModePicker({ connected, quickSpot = 'crown', onStart, onChangeSpot }: {
  connected?: boolean; quickSpot?: SpotKey; onStart: (mode: CaptureMode) => void; onChangeSpot?: () => void;
}) {
  const [mode, setMode] = useState<CaptureMode>('full');
  const quickName = SPOTS.find((s) => s.key === quickSpot)?.name ?? '정수리';
  const inner = Math.floor((useStageWidth() - 40 - 12) / 2) - 24;
  const small = Math.floor((inner - 6) / 2);
  return (
    <Stage top={<TopBar />} footer={<Button label={mode === 'full' ? '정밀 촬영 시작' : '간편 촬영 시작'} icon="camera" onPress={() => onStart(mode)} />}>
      <Title sub={connected === undefined ? undefined : connected ? '현미경이 연결됐어요' : '현미경을 폰에 꽂아 주세요'}>오늘은 어떻게 찍을까요?</Title>
      <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 20 }} accessibilityRole="radiogroup">
        <ModeCard selected={mode === 'quick'} onPress={() => setMode('quick')} title="간편 촬영" sub={`${quickName} 한 곳`} time="1분">
          <Head spot={quickSpot} size={inner} radius={20} />
        </ModeCard>
        <ModeCard selected={mode === 'full'} onPress={() => setMode('full')} title="정밀 촬영" sub="두피 다섯 곳" time="5분">
          <View style={{ width: inner, height: inner, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {AROUND.map((k) => <Head key={k} spot={k} size={small} radius={16} />)}
            <View style={[st.middle, { left: inner / 2 - small * 0.4 - 4, top: inner / 2 - small * 0.4 - 4 }]}><Head spot="crown" size={small * 0.8} radius={small * 0.4} /></View>
          </View>
        </ModeCard>
      </View>
      <View style={st.lines}>
        {(mode === 'quick' ? [`${quickName} 두피 상태를 볼 수 있어요`, `지난 ${quickName} 사진과 비교해요`] : MODE_LINES.full).map((l) => (
          <View key={l} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Icon name="check" size={18} color={soft.violet} />
            <Text variant="body" color={palette.ink}>{l}</Text>
          </View>
        ))}
      </View>
      {mode === 'quick' && onChangeSpot && (
        <Pressable onPress={onChangeSpot} accessibilityRole="button" style={st.change}>
          <Text variant="bodyStrong" color={soft.violet}>찍을 자리 바꾸기</Text>
        </Pressable>
      )}
      <View style={st.char}><MyDoppel width={150} expr="hello" /></View>
    </Stage>
  );
}

function ModeCard({ selected, onPress, title, sub, time, children }: { selected: boolean; onPress: () => void; title: string; sub: string; time: string; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={`${title}, ${sub}, ${time}`} style={[st.card, selected && { borderColor: soft.violet }]}>
      {children}
      <View style={{ paddingHorizontal: 4, paddingTop: 12, paddingBottom: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="headline">{title}</Text>
          <View style={[st.radio, selected && { backgroundColor: soft.violet, borderColor: soft.violet }]}>{selected && <Icon name="check" size={15} color="#FFFFFF" />}</View>
        </View>
        <Text variant="label" style={{ marginTop: 2 }}>{sub}</Text>
        <Text variant="label">{time}</Text>
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  check: { alignItems: 'center', justifyContent: 'center', backgroundColor: soft.violet },
  corner: { position: 'absolute', right: -3, top: -3, borderRadius: 16, borderWidth: 2, borderColor: '#FFFFFF' },
  strip: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: GUTTER, paddingBottom: space.md },
  ring: { padding: 2, borderWidth: 2, borderRadius: 20, borderColor: 'transparent' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  grid: { marginHorizontal: GUTTER, gap: 18, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 30, paddingHorizontal: 16, paddingVertical: 22, boxShadow: soft.shadow },
  card: { flex: 1, padding: 10, borderWidth: 2, borderColor: '#FFFFFF', borderRadius: 30, backgroundColor: '#FFFFFF', boxShadow: soft.shadow },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: '#D6D3DE', alignItems: 'center', justifyContent: 'center' },
  middle: { position: 'absolute', padding: 4, borderRadius: 60, backgroundColor: '#FFFFFF' },
  char: { flex: 1, minHeight: 150, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 10 },
  lines: { gap: 12, paddingTop: 28, paddingHorizontal: GUTTER + 8 },
  change: { alignSelf: 'flex-start', paddingTop: 14, paddingBottom: 6, paddingHorizontal: GUTTER + 8 },
});
