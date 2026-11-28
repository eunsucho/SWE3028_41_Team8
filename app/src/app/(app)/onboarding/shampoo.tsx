import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { StepDots } from '@/components/onboarding/StepDots';
import { Text } from '@/components/ui';
import { allProducts, concernByKey, useCatalogVersion } from '@/data/catalog';
import { shampooSubtitle } from '@/domain/firstTrial';
import { useSession } from '@/state/session';
import { color, palette, radius, space, type } from '@/theme/tokens';

const compact = (s: string) => s.replace(/\s+/g, '').toLowerCase();

/** 첫 체험 3단계 W3: 지금 쓰는 샴푸 찾기 (모아 둔 제품 목록). 없으면 이름만 적고 바로 해보기로 */
export default function Shampoo() {
  useCatalogVersion();
  const { profile } = useSession();
  const subtitle = shampooSubtitle(concernByKey(profile?.concerns?.[0]));
  const [q, setQ] = useState('');
  const query = compact(q);
  const results = query.length >= 1 ? allProducts().filter((p) => compact(`${p.brand}${p.name}`).includes(query)).slice(0, 20) : [];
  const typed = q.trim();

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <View style={s.top}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="뒤로" style={s.back}>
          <Icon name="chevron-left" />
        </Pressable>
        <StepDots step={3} />
      </View>

      <View style={s.head}>
        <Text style={s.title}>{'지금 쓰는 샴푸를\n알려 주세요'}</Text>
        <Text variant="body" color={color.text.secondary}>{subtitle}</Text>
      </View>

      <View style={s.search}>
        <Icon name="search" size={20} color={palette.violet} />
        <TextInput style={s.input} value={q} onChangeText={setQ} autoFocus placeholder="브랜드나 제품 이름" placeholderTextColor={color.text.tertiary}
          accessibilityLabel="샴푸 이름" returnKeyType="search" />
      </View>

      <ScrollView contentContainerStyle={s.list} keyboardShouldPersistTaps="handled">
        {results.map((p) => (
          <Pressable key={p.name} onPress={() => router.push({ pathname: '/onboarding/match', params: { name: p.name } })} accessibilityRole="button" style={s.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="micro" color={color.text.secondary}>{p.brand}</Text>
              <Text variant="bodyStrong" numberOfLines={2}>{p.name.replace(p.brand, '').trim() || p.name}</Text>
            </View>
            <Icon name="chevron-right" size={18} color={color.text.tertiary} />
          </Pressable>
        ))}
        {query.length >= 1 && results.length === 0 && (
          <Text variant="caption" color={color.text.secondary} style={{ paddingHorizontal: space.xs }}>모아 둔 샴푸 중에는 없어요.</Text>
        )}
        {typed.length >= 2 && (
          <Pressable accessibilityRole="button" style={s.manual}
            onPress={() => router.replace({ pathname: '/experiments/new', params: { type: 'shampoo', title: typed } })}>
            <Icon name="plus" size={18} color={palette.violet} />
            <View style={{ flex: 1, gap: 1 }}>
              <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }} numberOfLines={1}>{`'${typed}' 이름으로 4주 확인하기`}</Text>
              <Text variant="micro" color={color.text.secondary}>목록에 없어요 · 이름만 적고 바로 4주 확인을 시작해요</Text>
            </View>
          </Pressable>
        )}
        {query.length === 0 && (
          <Text variant="caption" color={color.text.tertiary} style={{ paddingHorizontal: space.xs }}>{`샴푸 ${allProducts().length}개의 전성분을 모아 뒀어요. 목록에 없으면 이름만 적어도 돼요.`}</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.canvas },
  top: { height: 44, justifyContent: 'center', paddingHorizontal: space.md },
  back: { position: 'absolute', left: space.md, zIndex: 1 },
  head: { paddingHorizontal: space.lg, marginTop: space.lg, gap: space.sm },
  title: { fontSize: 27, lineHeight: 36, fontWeight: '800', letterSpacing: -0.5, color: color.text.primary },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 54, marginHorizontal: space.lg, marginTop: space.lg,
    borderWidth: 1.5, borderColor: palette.violetSoft, borderRadius: radius.full, paddingHorizontal: space.md, backgroundColor: '#FFFFFF' },
  input: { ...type.body, flex: 1, color: color.text.primary },
  list: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xl, gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: color.bg.subtle, borderRadius: radius.lg, paddingVertical: space.sm, paddingHorizontal: space.md },
  manual: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.lg, borderWidth: 1.5, borderStyle: 'dashed', borderColor: palette.violetSoft,
    paddingVertical: space.sm, paddingHorizontal: space.md, marginTop: space.xs },
});
