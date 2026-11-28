import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Illustration } from '@/components/Art';
import { Chip, Screen, SectionGap, Text } from '@/components/ui';
import { backend, type Experiment } from '@/data';
import { allIngredients, findProduct, productCount, recommendFor, recommendedIngredients, useCatalogVersion } from '@/data/catalog';
import type { Ingredient } from '@/data/ingredients';
import { TYPE_NAME } from '@/domain/scalpDegree';
import type { ScalpType } from '@/domain/scalpType';
import { SYMPTOM, SYMPTOMS, type SymptomKey } from '@/domain/symptoms';
import { color, palette, radius, space, type } from '@/theme/tokens';

export default function IngredientsTab() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SymptomKey | 'all'>('all');
  const [scalpType, setScalpType] = useState<ScalpType | null>(null);
  const [running, setRunning] = useState<Experiment | null>(null);

  useFocusEffect(
    useCallback(() => {
      backend.listObservations(20).then((l) => setScalpType(l.find((o) => o.status === 'done' && o.result?.scalp_type)?.result?.scalp_type ?? null)).catch(() => {});
      backend.listExperiments().then((l) => setRunning(l.find((e) => e.status === 'running' && e.product_name) ?? null)).catch(() => {});
    }, []),
  );

  const version = useCatalogVersion();
  // 유형 → 추천 묶음 (Supabase recommendations 표)
  const focus = recommendFor(scalpType).focus;
  const forMe = recommendedIngredients(scalpType);
  const myProduct = findProduct(running?.product_name);
  const q = query.trim();
  const list = useMemo(() => allIngredients().filter((i) => (filter === 'all' || i.symptoms.includes(filter))
    && (!q || i.name.includes(q) || i.en.toLowerCase().includes(q.toLowerCase()))), [filter, q, version]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen>
      <View style={{ height: space.md }} />
      <Text variant="title1">성분</Text>
      <TextInput value={query} onChangeText={setQuery} placeholder="샴푸 뒷면의 성분 이름을 찾아보세요" placeholderTextColor={color.text.tertiary}
        style={s.search} accessibilityLabel="성분 검색" />

      {!q && (
        <>
          <View style={s.forMe}>
            <Text variant="headline">{scalpType ? `${TYPE_NAME[scalpType]} 두피에 도움 돼요` : '두피에 도움 되는 성분'}</Text>
            <Text variant="caption" color={color.text.secondary}>{`${focus.map((k) => SYMPTOM[k].label).join('와 ')}를 기준으로 골랐어요`}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.lg, marginTop: space.sm }}
              contentContainerStyle={{ paddingHorizontal: space.lg }}>
              {forMe.map((i, n) => (
                <Pressable key={i.key} onPress={() => router.push(`/ingredient/${i.key}`)} accessibilityRole="button"
                  style={[s.forMeItem, n < forMe.length - 1 && s.forMeDivider]}>
                  {i.icon ? <Image source={i.icon} style={{ width: 48, height: 48 }} /> : null}
                  <Text variant="bodyStrong">{i.name}</Text>
                  <Text variant="caption" color={color.text.secondary}>{i.short}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable onPress={() => router.push('/shampoos')} accessibilityRole="button" style={s.findBtn}>
              <Text variant="bodyStrong" color="#FFFFFF">이 성분이 든 샴푸 찾기</Text>
              <Text variant="bodyStrong" color="#FFFFFF">›</Text>
            </Pressable>
          </View>

          {running && (
            <>
              <Text variant="headline">지금 쓰는 샴푸</Text>
              <Pressable onPress={() => router.push(`/experiments/${running.id}`)} style={s.product} accessibilityRole="button">
                <View style={s.productThumb}><Illustration name="shampoo" size={52} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>{running.product_name}</Text>
                  {myProduct ? (
                    <Text variant="caption">
                      <Text variant="caption" color={palette.violet}>{`도움 성분 ${myProduct.look.length}`}</Text>
                      <Text variant="caption" color={color.text.tertiary}>{'  ·  '}</Text>
                      <Text variant="caption" color={palette.rose}>{`주의 성분 ${myProduct.caution.length}`}</Text>
                    </Text>
                  ) : (
                    <Text variant="caption" color={color.text.secondary}>아직 성분 정보가 없는 제품이에요</Text>
                  )}
                </View>
                <Text variant="headline" color={color.text.tertiary}>›</Text>
              </Pressable>
            </>
          )}

          <Text variant="headline">조심하면 좋은 성분</Text>
          <Text variant="caption" color={color.text.secondary} style={{ marginTop: -space.sm }}>민감한 두피라면 피하는 게 좋아요</Text>
          {allIngredients().filter((i) => i.kind === 'caution').slice(0, 3).map((i) => (
            <Pressable key={i.key} onPress={() => router.push(`/ingredient/${i.key}`)} style={s.caution} accessibilityRole="button">
              <View style={s.bang}><Text variant="label" color={palette.rose} style={{ fontWeight: '700' }}>!</Text></View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{i.name}</Text>
                <Text variant="caption" color={color.text.secondary}>{i.short}</Text>
              </View>
              <Text variant="micro" color={color.text.tertiary}>{`샴푸 ${productCount(i.key)}개`}</Text>
            </Pressable>
          ))}
          <SectionGap />
        </>
      )}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text variant="headline">성분 사전</Text>
        <Text variant="caption" color={color.text.secondary}>{`${list.length}개`}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ paddingHorizontal: space.lg, gap: 6 }}>
        <Chip label="전체" selected={filter === 'all'} onPress={() => setFilter('all')} />
        {SYMPTOMS.map((sy) => <Chip key={sy.key} label={sy.label} selected={filter === sy.key} onPress={() => setFilter(sy.key)} />)}
      </ScrollView>
      {list.map((i) => <Row key={i.key} i={i} />)}
      {list.length === 0 && <Text color={color.text.secondary}>찾는 성분이 아직 사전에 없어요.</Text>}
    </Screen>
  );
}

function Row({ i }: { i: Ingredient }) {
  const n = productCount(i.key);
  return (
    <Pressable onPress={() => router.push(`/ingredient/${i.key}`)} style={s.row} accessibilityRole="button">
      {i.icon ? <Image source={i.icon} style={{ width: 32, height: 32 }} />
        : <View style={[s.bang, { width: 32, height: 32, borderRadius: 16 }]}><Text variant="label" color={palette.rose} style={{ fontWeight: '700' }}>!</Text></View>}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{i.name}</Text>
        <Text variant="caption" color={color.text.secondary}>
          {i.kind === 'pharmacy' ? '약국 성분 · 약사에게 물어보세요' : `${i.short}${n ? ` · 샴푸 ${n}개` : ''}`}
        </Text>
      </View>
      <Text variant="headline" color={color.text.tertiary}>›</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  search: { ...type.body, height: 48, borderRadius: radius.full, backgroundColor: color.bg.subtle, paddingHorizontal: space.lg, color: color.text.primary },
  forMe: { backgroundColor: palette.lavender, marginHorizontal: -space.lg, paddingHorizontal: space.lg, paddingVertical: space.lg, gap: 4 },
  forMeItem: { width: 150, paddingRight: 12, gap: 4 },
  findBtn: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.md,
    backgroundColor: palette.violet, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: 14,
  },
  forMeDivider: { borderRightWidth: 1, borderRightColor: color.border.divider, marginRight: 12 },
  product: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderColor: color.border.default, borderRadius: radius.lg, padding: space.sm },
  productThumb: { width: 56, height: 56, borderRadius: 14, backgroundColor: palette.lavender, alignItems: 'center', justifyContent: 'center' },
  caution: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 4 },
  bang: { width: 28, height: 28, borderRadius: 14, backgroundColor: palette.pinkSubtle, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xs, borderBottomWidth: 1, borderBottomColor: color.border.default },
});
