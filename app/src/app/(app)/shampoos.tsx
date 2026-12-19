import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Chip, NavBar, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { findShampoos, finderIngredients, goodForMe, ingredient, isFinderIngredient, useCatalogVersion } from '@/data/catalog';
import { TYPE_NAME } from '@/domain/scalpDegree';
import type { ScalpType } from '@/domain/scalpType';
import type { ShampooHit } from '@/domain/shampooFinder';
import { color, palette, radius, space } from '@/theme/tokens';

const PAGE = 30;
const nameOf = (k: string) => ingredient(k)?.name ?? k;

/**
 * 성분으로 샴푸 찾기 (성분 사전의 반대 방향).
 * 처음 고른 성분 = ?keys= (성분 상세에서 옴) → 없으면 나에게 좋은 성분(첫 체험 고민 → 최근 유형) → 그것도 없으면 직접 고른다.
 * 약국 성분은 고를 수 없고, 구매 링크는 달지 않는다.
 */
export default function Shampoos() {
  const { keys } = useLocalSearchParams<{ keys?: string }>();
  const version = useCatalogVersion();
  const fromParam = useMemo(() => (keys ? keys.split(',').filter(isFinderIngredient) : []), [keys, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const [type, setType] = useState<ScalpType | null>(null);
  const [selected, setSelected] = useState<string[] | null>(fromParam.length ? fromParam : null);
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);

  // 처음 고른 성분을 정하려면 최근 유형이 필요하다 (성분 상세에서 왔으면 그대로)
  useEffect(() => {
    if (selected) return;
    backend.listObservations(20)
      .then((l) => l.find((o) => o.status === 'done' && o.result?.scalp_type)?.result?.scalp_type ?? null)
      .catch(() => null)
      .then((t) => { setType(t); setSelected(goodForMe(t, null)); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const picked = selected ?? [];
  const hits = useMemo(() => findShampoos(picked), [picked, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const chips = useMemo(() => {
    const all = finderIngredients().map((i) => i.key as string);
    return [...picked.filter((k) => all.includes(k)), ...all.filter((k) => !picked.includes(k))];
  }, [selected, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (k: string) => {
    setLimit(PAGE);
    setSelected(picked.includes(k) ? picked.filter((x) => x !== k) : [...picked, k]);
  };

  // 처음 골라 두는 성분은 두피 유형 기준 (12/7 UT 뒤, 고민은 태그로만)
  const lead = fromParam.length
    ? `${fromParam.map(nameOf).join(', ')} 성분이 든 샴푸예요.`
    : type
        ? `${TYPE_NAME[type]} 두피에 도움 되는 성분으로 골랐어요.`
      : '도움 받고 싶은 성분을 골라 보세요.';

  return (
    <Screen header={<NavBar leading="back" onLeading={() => router.back()} />}>
      <Text variant="title1">나에게 맞는 샴푸</Text>
      {selected && <Text>{lead}</Text>}

      <View style={s.chips}>
        {chips.map((k) => <Chip key={k} label={nameOf(k)} selected={picked.includes(k)} onPress={() => toggle(k)} />)}
      </View>

      {selected && (picked.length === 0 ? (
        <Text variant="bodyStrong">성분을 하나 이상 골라 주세요.</Text>
      ) : (
        <>
          <Text variant="headline">{`샴푸 ${hits.length}개`}</Text>
          {hits.length === 0 && <Text>고른 성분이 든 샴푸가 아직 없어요. 다른 성분도 골라 보세요.</Text>}
          {hits.slice(0, limit).map((h) => {
            const id = `${h.product.brand}|${h.product.name}`;
            return <Row key={id} h={h} picked={picked.length} open={open === id} onPress={() => setOpen(open === id ? null : id)} />;
          })}
          {hits.length > limit && <Button variant="secondary" label={`${Math.min(PAGE, hits.length - limit)}개 더 보기`} onPress={() => setLimit(limit + PAGE)} />}
          <Text variant="label">{'성분이 들었는지만 봤어요.\n얼마나 들었는지는 알 수 없어요.'}</Text>
        </>
      ))}
    </Screen>
  );
}

function Row({ h, picked, open, onPress }: { h: ShampooHit; picked: number; open: boolean; onPress: () => void }) {
  const weak = h.cautions.filter((k) => !h.strongCautions.includes(k));
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ expanded: open }}
      accessibilityLabel={`${h.product.name}, 고른 성분 ${h.matched.length}개${h.strongCautions.length ? `, 조심할 성분 ${h.strongCautions.length}개` : ''}`}
      style={[s.row, open && s.rowOpen]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }}>{h.product.brand}</Text>
          <Text variant="bodyStrong" numberOfLines={open ? undefined : 2}>{h.product.name}</Text>
        </View>
        <View style={s.count}>
          <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }}>{`${h.matched.length}/${picked}`}</Text>
        </View>
      </View>
      <Text variant="label" color={palette.violet}>{`✓ ${h.matched.map(nameOf).join(' · ')}`}</Text>
      {h.strongCautions.length > 0 && <Text variant="label" color={palette.rose}>{`! ${h.strongCautions.map(nameOf).join(' · ')}`}</Text>}
      {open && (
        <View style={s.detail}>
          <Text variant="bodyStrong">도움 성분</Text>
          <Text>{h.product.look.filter(isFinderIngredient).map(nameOf).join(', ') || '없어요'}</Text>
          <Text variant="bodyStrong" style={{ marginTop: space.xs }}>조심할 성분</Text>
          {h.cautions.length
            ? [...h.strongCautions, ...weak].map((k) => (
              <View key={k}>
                <Text>{nameOf(k)}</Text>
                {ingredient(k)?.short ? <Text variant="label" color={palette.rose}>{ingredient(k)?.short}</Text> : null}
              </View>
            ))
            : <Text>없어요</Text>}
          {weak.length > 0 && h.strongCautions.length === 0 && <Text variant="label">약한 주의 성분이라 참고만 하면 돼요.</Text>}
        </View>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  row: { borderWidth: 1, borderColor: color.border.default, borderRadius: radius.lg, padding: space.md, gap: 4 },
  rowOpen: { borderColor: palette.violetSoft, borderWidth: 2 },
  count: { backgroundColor: palette.lavender, borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 4 },
  detail: { borderTopWidth: 1, borderTopColor: color.border.default, marginTop: space.xs, paddingTop: space.sm, gap: 2 },
});
