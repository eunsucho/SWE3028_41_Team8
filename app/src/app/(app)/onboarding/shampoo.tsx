import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { GUTTER, Stage, TextButton, Title, TopBar } from '@/components/onboarding/kit';
import { Text } from '@/components/ui';
import { allProducts, concernByKey, useCatalogVersion } from '@/data/catalog';
import { shampooSubtitle } from '@/domain/firstTrial';
import { goHome } from '@/state/firstCapture';
import { useSession } from '@/state/session';
import { color, palette, soft, space, type } from '@/theme/tokens';

const compact = (s: string) => s.replace(/\s+/g, '').toLowerCase();
const BRANDS = 10;

/** 지금 쓰는 샴푸 찾기 (Figma 26번 14). 브랜드를 눌러 고르거나 이름으로 찾는다. 목록에 없으면 이름만 적고 기록으로 */
export default function Shampoo() {
  const version = useCatalogVersion();
  const { profile } = useSession();
  const [q, setQ] = useState('');
  // 제품이 많은 브랜드부터
  const brands = useMemo(() => {
    const n = new Map<string, number>();
    for (const p of allProducts()) n.set(p.brand, (n.get(p.brand) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]).slice(0, BRANDS).map(([b]) => b);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
  const [picked, setPicked] = useState<string | null>(null);
  const brand = picked ?? brands[0];
  const query = compact(q);
  const typed = q.trim();
  const results = query
    ? allProducts().filter((p) => compact(`${p.brand}${p.name}`).includes(query)).slice(0, 20)
    : allProducts().filter((p) => p.brand === brand);

  return (
    <Stage top={<TopBar step={2} />} footer={<TextButton label="나중에 할게요" onPress={goHome} />}>
      <Title sub={shampooSubtitle(concernByKey(profile?.concerns?.[0]))}>지금 쓰는 샴푸를 알려 주세요</Title>
      <View style={s.search}>
        <Icon name="search" size={21} color={soft.sub} />
        <TextInput style={s.input} value={q} onChangeText={setQ} placeholder="제품 이름이나 브랜드" placeholderTextColor={color.text.tertiary}
          accessibilityLabel="샴푸 이름" returnKeyType="search" />
        {q.length > 0 && <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="지우기"><Icon name="close" size={18} color={soft.sub} /></Pressable>}
      </View>
      {!query && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.brands}>
          {brands.map((b) => (
            <Pressable key={b} onPress={() => setPicked(b)} accessibilityRole="button" accessibilityState={{ selected: b === brand }} style={[s.brand, b === brand && { backgroundColor: palette.ink }]}>
              <Text variant="label" color={b === brand ? '#FFFFFF' : palette.ink} style={{ fontWeight: b === brand ? '700' : '500' }}>{b}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <View style={[s.list, query ? { marginTop: space.md } : null]}>
        {results.map((p, i) => (
          <Pressable key={p.name} onPress={() => router.push({ pathname: '/onboarding/match', params: { name: p.name } })} accessibilityRole="button" style={[s.row, i > 0 && s.line]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="caption" color={soft.sub}>{p.brand}</Text>
              <Text variant="bodyStrong" style={{ fontSize: 16 }} numberOfLines={2}>{p.name.replace(p.brand, '').trim() || p.name}</Text>
            </View>
            <Icon name="chevron-right" size={18} color="#B4B0BF" />
          </Pressable>
        ))}
        {query.length > 0 && results.length === 0 && <Text color={soft.sub} style={{ paddingVertical: 18 }}>목록에 없는 샴푸예요.</Text>}
        {typed.length >= 2 && (
          <Pressable accessibilityRole="button" style={[s.row, s.line]}
            onPress={() => router.push({ pathname: '/experiments/new', params: { type: 'shampoo', title: typed } })}>
            <View style={{ flex: 1, gap: 1 }}>
              <Text variant="bodyStrong" color={soft.violet} numberOfLines={1}>{`'${typed}' 그대로 쓰기`}</Text>
              <Text variant="caption" color={soft.sub}>성분은 못 보지만 기록은 시작할 수 있어요</Text>
            </View>
            <Icon name="chevron-right" size={18} color={soft.violet} />
          </Pressable>
        )}
      </View>
    </Stage>
  );
}

const s = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 56, marginHorizontal: GUTTER, borderRadius: 28, paddingHorizontal: 20, backgroundColor: '#FFFFFF', boxShadow: soft.shadow },
  input: { ...type.body, lineHeight: undefined, flex: 1, height: 54, color: color.text.primary, outlineWidth: 0, outlineStyle: 'solid' },
  brands: { gap: 8, paddingHorizontal: GUTTER, paddingVertical: space.lg },
  brand: { height: 38, borderRadius: 19, paddingHorizontal: 15, justifyContent: 'center', backgroundColor: '#E9E6F0' },
  list: { marginHorizontal: GUTTER, backgroundColor: '#FFFFFF', borderRadius: 28, paddingHorizontal: 22, boxShadow: soft.shadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 16 },
  line: { borderTopWidth: 1, borderTopColor: soft.hair },
});
