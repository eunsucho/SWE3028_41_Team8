// 온보딩 화면들이 같이 쓰는 조각 (Figma 26번 "온보딩 2D 전체", 12/3).
import { router } from 'expo-router';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { MIX, TUFTS } from '@/components/doppel/shapes';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/ui';
import { palette, soft, space } from '@/theme/tokens';

export const GUTTER = 24;
/** 그림이 너무 커지지 않게 막은 화면 너비 (태블릿·웹) */
export function useStageWidth() {
  return Math.min(useWindowDimensions().width, 440);
}

/** 위에서 아래로 두 색 바탕 */
export function Gradient({ colors, style }: { colors: readonly [string, string]; style?: StyleProp<ViewStyle> }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={colors[0]} /><Stop offset="1" stopColor={colors[1]} /></LinearGradient></Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** 연회색 바탕 가운데의 은은한 흰 빛 */
export function Glow({ top = '8%' }: { top?: `${number}%` }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: '-35%', width: '170%', top, aspectRatio: 1 }}>
      <Svg width="100%" height="100%">
        <Defs><RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} /></RadialGradient></Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** 진행 표시: 머리카락 세 가닥이 단계마다 하나씩 색을 얻는다 */
export function StepTufts({ step }: { step: number }) {
  return (
    <View accessible accessibilityLabel={`3단계 중 ${step}단계`}>
      <Svg width={48} height={30} viewBox="-400 -390 800 500">
        {TUFTS.up.map((d, i) => d && <Path key={i} d={d} fill={i < step ? MIX[i] : '#CFCBDA'} />)}
      </Svg>
    </View>
  );
}

/** 맨 위 줄: 뒤로 · 가운데(진행 표시나 글자) · 오른쪽 글자 버튼 */
export function TopBar({ step, title, onBack, right, onRight }: {
  step?: number; title?: string; onBack?: (() => void) | null; right?: string; onRight?: () => void;
}) {
  const back = onBack === undefined ? () => (router.canGoBack() ? router.back() : router.replace('/')) : onBack;
  return (
    <View style={k.top}>
      {back && (
        <Pressable onPress={back} hitSlop={12} accessibilityRole="button" accessibilityLabel="뒤로" style={k.back}><Icon name="chevron-left" /></Pressable>
      )}
      {step != null ? <StepTufts step={step} /> : title ? <Text variant="headline">{title}</Text> : null}
      {right && (
        <Pressable onPress={onRight} hitSlop={12} accessibilityRole="button" style={k.right}><Text variant="label" color={soft.sub}>{right}</Text></Pressable>
      )}
    </View>
  );
}

/** 가운데 제목과 한두 줄 설명 */
export function Title({ children, sub, over, size = 25 }: { children: ReactNode; sub?: string; over?: string; size?: number }) {
  return (
    <View style={k.titleBox}>
      {over && <Text variant="body" color={soft.sub} style={k.center}>{over}</Text>}
      <Text accessibilityRole="header" style={[k.title, { fontSize: size, lineHeight: Math.round(size * 1.36) }]}>{children}</Text>
      {sub && <Text variant="body" color={soft.sub} style={k.center}>{sub}</Text>}
    </View>
  );
}

/** 화면 틀. background가 없으면 연회색 + 흰 빛. 내용이 길면 가운데만 밀린다 */
export function Stage({ top, children, footer, background, scroll = true }: {
  top?: ReactNode; children: ReactNode; footer?: ReactNode; background?: ReactNode; scroll?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[k.screen, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">{background ?? <Glow />}</View>
      {top}
      {scroll
        ? <ScrollView contentContainerStyle={k.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
        : <View style={[k.body, { flex: 1 }]}>{children}</View>}
      {footer && <View style={k.footer}>{footer}</View>}
    </View>
  );
}

/** 글자만 있는 두 번째 버튼 */
export function TextButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={6} accessibilityRole="button" style={k.textButton}>
      <Text variant="body" color={soft.sub} style={{ fontWeight: '500' }}>{label}</Text>
    </Pressable>
  );
}

/** 두플갱어가 있는 라벤더 방. floor = 바닥 높이(아래에서). 캐릭터는 바닥에 앉힌다 */
export function Room({ height, floor = 60, children, char, radius = 34, style }: {
  height?: number; floor?: number; children?: ReactNode; char?: ReactNode; radius?: number; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ height, borderRadius: radius, overflow: 'hidden', backgroundColor: soft.room[1] }, style]}>
      <Gradient colors={soft.room} />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: floor, backgroundColor: soft.floor }} />
      {char && <View style={{ position: 'absolute', left: 0, right: 0, bottom: floor * 0.42, alignItems: 'center' }}>{char}</View>}
      {children}
    </View>
  );
}

/** 현미경 사진. 자르지 않고 찍힌 비율 그대로(보통 4:3) 흰 틀에 담는다. uri가 없으면 빈 틀 */
export function PhotoFrame({ uri, width, frame = 6, radius = 22, caption, tilt = 0, empty, shadow = true }: {
  uri?: string | null; width: number; frame?: number; radius?: number; caption?: string; tilt?: number; empty?: ReactNode; shadow?: boolean;
}) {
  const [ratio, setRatio] = useState(4 / 3);
  useEffect(() => {
    if (!uri) return;
    let alive = true;
    // 앨범에서 고른 세로 사진은 화면을 다 차지하지 않게 3:4까지만
    Image.getSize(uri, (w, h) => { if (alive && w > 0 && h > 0) setRatio(Math.max(3 / 4, Math.min(16 / 9, w / h))); }, () => {});
    return () => { alive = false; };
  }, [uri]);
  const inner = width - frame * 2;
  return (
    <View style={[{ width, padding: frame, borderRadius: radius + frame, backgroundColor: '#FFFFFF' }, shadow && { boxShadow: soft.deepShadow }, tilt !== 0 && { transform: [{ rotate: `${tilt}deg` }] }]}>
      <View style={{ width: inner, height: inner / ratio, borderRadius: radius, overflow: 'hidden', backgroundColor: '#EDE8FD', alignItems: 'center', justifyContent: 'center' }}>
        {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="내 두피 사진" /> : empty}
      </View>
      {caption && <Text variant="bodyStrong" style={{ textAlign: 'center', paddingTop: 8, paddingBottom: 6 }}>{caption}</Text>}
    </View>
  );
}

/** 하나 고르기 목록 */
export function PickList<T extends string | number>({ rows, value, onChange }: {
  rows: { key: T; label: string; sub?: string }[]; value: T | null; onChange: (key: T) => void;
}) {
  return (
    <View style={k.card}>
      {rows.map((r, i) => {
        const on = r.key === value;
        return (
          <Pressable key={r.key} onPress={() => onChange(r.key)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[k.pick, i > 0 && k.line, { minHeight: r.sub ? 70 : 60 }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong" style={{ fontSize: 16 }}>{r.label}</Text>
              {r.sub && <Text variant="caption" color={soft.sub}>{r.sub}</Text>}
            </View>
            <View style={[k.radio, on && { backgroundColor: soft.violet, borderColor: soft.violet }]}>{on && <Icon name="check" size={16} color="#FFFFFF" />}</View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 비눗방울 */
export function Bubble({ size, children }: { size: number; children?: ReactNode }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg viewBox="0 0 100 100" width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs><RadialGradient id={id} cx="36%" cy="32%" rx="72%" ry="72%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} /><Stop offset="0.6" stopColor="#FFFFFF" stopOpacity={0.62} /><Stop offset="1" stopColor="#E6DDFF" stopOpacity={0.75} /></RadialGradient></Defs>
        <Circle cx={50} cy={50} r={48.5} fill={`url(#${id})`} stroke="#FFFFFF" strokeWidth={2} />
        <Path d="M14.5 39.5 A37 37 0 0 1 36 16" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" fill="none" />
      </Svg>
      {children}
    </View>
  );
}

const k = StyleSheet.create({
  screen: { flex: 1, backgroundColor: soft.page, overflow: 'hidden' },
  top: { height: 48, alignItems: 'center', justifyContent: 'center' },
  back: { position: 'absolute', left: 14, top: 12 },
  right: { position: 'absolute', right: GUTTER, top: 14 },
  titleBox: { alignItems: 'center', gap: 6, paddingTop: 10, paddingBottom: space.lg, paddingHorizontal: GUTTER },
  title: { fontWeight: '700', letterSpacing: -0.8, color: palette.ink, textAlign: 'center' },
  center: { textAlign: 'center' },
  body: { flexGrow: 1, width: '100%', maxWidth: 440, alignSelf: 'center', paddingBottom: space.lg },
  footer: { width: '100%', maxWidth: 440, alignSelf: 'center', paddingHorizontal: GUTTER, paddingTop: space.sm, gap: 4 },
  textButton: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: space.md },
  card: { marginHorizontal: GUTTER, backgroundColor: '#FFFFFF', borderRadius: 26, paddingHorizontal: 22, boxShadow: soft.shadow },
  pick: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 10 },
  line: { borderTopWidth: 1, borderTopColor: soft.hair },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: '#D6D3DE', alignItems: 'center', justifyContent: 'center' },
});
