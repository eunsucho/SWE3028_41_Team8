import { Children, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text as RNText, View, type TextProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LEVEL_LABEL } from '@/domain/items';
import { keepWords, MEDICAL_NOTE } from '@/domain/wording';
import { color, radius, space, type, type TypeVariant } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';

// 한국어가 단어 중간에서 줄바꿈되지 않게
const KEEP = (Platform.OS === 'web' ? { wordBreak: 'keep-all' } : null) as object | null;
const wrap = (children: ReactNode) =>
  Platform.OS === 'android' ? Children.map(children, (c) => (typeof c === 'string' ? keepWords(c) : c)) : children;

export function Text({ variant = 'body', color: c = color.text.primary, style, children, ...rest }:
  TextProps & { variant?: TypeVariant; color?: string }) {
  return <RNText lineBreakStrategyIOS="hangul-word" {...rest} style={[type[variant], { color: c }, KEEP, style]}>{wrap(children)}</RNText>;
}

/** 화면 맨 아래 안내: 의학적 진단이 아니다 */
export function MedicalNote() {
  return <Text variant="micro" color={color.text.tertiary}>{MEDICAL_NOTE.replace(', ', ',\n')}</Text>;
}

export function Screen({ children, scroll = true, footer, header }:
  { children: ReactNode; scroll?: boolean; footer?: ReactNode; header?: ReactNode }) {
  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      {header}
      {scroll ? (
        <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      ) : (
        <View style={[s.body, { flex: 1 }]}>{children}</View>
      )}
      {footer ? <View style={s.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

export function NavBar({ title, leading = 'back', onLeading, trailing }:
  { title?: string; leading?: 'back' | 'close' | 'none'; onLeading?: () => void; trailing?: ReactNode }) {
  return (
    <View style={s.nav}>
      <View style={s.navSide}>
        {leading !== 'none' && (
          <Pressable onPress={onLeading} hitSlop={12} accessibilityRole="button" accessibilityLabel={leading === 'back' ? '뒤로' : '닫기'}>
            <Icon name={leading === 'back' ? 'chevron-left' : 'close'} />
          </Pressable>
        )}
      </View>
      <Text variant="headline" style={{ flex: 1, textAlign: 'center' }} numberOfLines={1}>{title ?? ''}</Text>
      <View style={[s.navSide, { alignItems: 'flex-end' }]}>{trailing}</View>
    </View>
  );
}

export function Button({ label, onPress, variant = 'primary', disabled, loading, icon, style }: {
  label: string; onPress?: () => void; variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean; loading?: boolean; icon?: IconName; style?: ViewStyle;
}) {
  const bg = variant === 'primary' ? (disabled ? color.bg.muted : color.bg.inverse) : variant === 'secondary' ? color.bg.canvas : 'transparent';
  const fg = variant === 'primary' ? (disabled ? color.text.tertiary : color.text.inverse) : variant === 'secondary' ? color.text.primary : color.text.secondary;
  return (
    <Pressable onPress={onPress} disabled={disabled || loading} accessibilityRole="button"
      style={({ pressed }) => [s.button, { backgroundColor: bg, opacity: pressed ? 0.85 : 1 },
        variant === 'secondary' && { borderWidth: 1, borderColor: color.border.default }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : (
        <View style={s.row}>
          {icon ? <Icon name={icon} size={20} color={fg} /> : null}
          <Text variant="bodyStrong" color={fg} style={{ fontWeight: '700' }}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }}
      style={[s.chip, selected ? { backgroundColor: color.bg.inverse, borderColor: color.bg.inverse } : null]}>
      <Text variant="label" color={selected ? color.text.inverse : color.text.primary}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, tone = 'outline', style }: { children: ReactNode; tone?: 'outline' | 'subtle' | 'accent'; style?: ViewStyle }) {
  const bg = tone === 'subtle' ? color.bg.subtle : tone === 'accent' ? color.bg.accentSubtle : color.bg.canvas;
  return <View style={[s.card, { backgroundColor: bg }, tone === 'outline' && { borderWidth: 1, borderColor: color.border.default }, style]}>{children}</View>;
}

/** grade 0~3. label을 주면 그 글자로(두피 타입 정도: 없음·약간·보통·뚜렷), dotGrade로 점 색만 따로 정할 수 있다 */
export function SeverityBadge({ grade, muted, label, dotGrade }: { grade: number; muted?: boolean; label?: string; dotGrade?: number }) {
  return (
    <View style={[s.badge, muted && { opacity: 0.5 }]}>
      <View style={[s.dot, { backgroundColor: color.severity[dotGrade ?? grade] }]} />
      <Text variant="micro">{label ?? LEVEL_LABEL[grade]}</Text>
    </View>
  );
}

/** 작은 둥근 라벨 (진행 중, 해봤어요, −11 같은 것) */
export function Pill({ label, bg = color.bg.subtle, fg = color.text.secondary, size = 'sm' }:
  { label: string; bg?: string; fg?: string; size?: 'sm' | 'md' }) {
  return (
    <View style={[s.pill, size === 'md' && { paddingHorizontal: 12, paddingVertical: 6 }, { backgroundColor: bg }]}>
      <Text variant={size === 'md' ? 'label' : 'micro'} color={fg} style={{ fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

/** 섹션 사이 굵은 회색 띠 (화면 가로 전체) */
export function SectionGap() {
  return <View style={{ height: 8, backgroundColor: color.bg.subtle, marginHorizontal: -space.lg, marginVertical: space.xs }} />;
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: color.border.default }} />;
}

export function Notice({ children, icon = 'info', tone = 'subtle' }: { children: ReactNode; icon?: IconName; tone?: 'subtle' | 'warn' }) {
  return (
    <View style={[s.notice, { backgroundColor: tone === 'warn' ? color.status.worsenedSubtle : color.bg.subtle }]}>
      <Icon name={icon} size={18} color={color.text.secondary} />
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.canvas },
  body: { paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.md },
  footer: { paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.xs, gap: space.xs },
  nav: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md },
  navSide: { minWidth: 44 },
  button: { height: 54, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.full, borderWidth: 1, borderColor: color.bg.subtle, backgroundColor: color.bg.subtle },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full, backgroundColor: color.bg.subtle },
  dot: { width: 6, height: 6, borderRadius: 3 },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.full },
  notice: { flexDirection: 'row', gap: space.xs, padding: space.sm, borderRadius: radius.md, alignItems: 'flex-start' },
});
