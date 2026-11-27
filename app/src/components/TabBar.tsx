import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openCapture } from '@/capture/openCapture';
import { color, palette } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';
import { Text } from './ui';

// 홈 · 기록 · [카메라] · 성분 · 마이 (2026-11-25). 해보기 탭은 없애고 홈(진행 중 카드)·기록(지난 기간)으로 나눴다.
const TABS: { name: string; href: '/' | '/history' | '/ingredients' | '/my'; label: string; icon: IconName }[] = [
  { name: 'index', href: '/', label: '홈', icon: 'home' },
  { name: 'history', href: '/history', label: '기록', icon: 'history' },
  { name: 'ingredients', href: '/ingredients', label: '성분', icon: 'drop' },
  { name: 'my', href: '/my', label: '마이', icon: 'my' },
];


export function TabBar({ state }: { state: { index: number; routes: { name: string }[] } }) {
  const insets = useSafeAreaInsets();
  const active = state.routes[state.index]?.name;
  const item = (t: (typeof TABS)[number]) => {
    const on = active === t.name;
    const c = on ? color.text.primary : color.text.tertiary;
    return (
      <Pressable key={t.name} style={s.item} onPress={() => router.navigate(t.href)} accessibilityRole="tab"
        accessibilityState={{ selected: on }} accessibilityLabel={t.label}>
        <Icon name={t.icon} color={c} />
        <Text variant="micro" color={c} style={on ? { fontWeight: '700' } : undefined}>{t.label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {item(TABS[0])}
      {item(TABS[1])}
      <View style={s.item}>
        <Pressable onPress={openCapture}style={({ pressed }) => [s.camera, pressed && { opacity: 0.85 }]}
          accessibilityRole="button" accessibilityLabel="두피 찍기">
          <Icon name="camera" color="#FFFFFF" size={26} />
        </Pressable>
      </View>
      {item(TABS[2])}
      {item(TABS[3])}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 8, paddingHorizontal: 8, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: color.border.default },
  item: { flex: 1, alignItems: 'center', gap: 3, paddingTop: 4 },
  camera: { width: 56, height: 56, borderRadius: 28, backgroundColor: palette.ink, alignItems: 'center', justifyContent: 'center', marginTop: -6 },
});
