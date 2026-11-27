import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { LivelyCharacter } from '@/components/Art';
import { Icon } from '@/components/Icon';
import { StepDots } from '@/components/onboarding/StepDots';
import { Button, Screen, Text } from '@/components/ui';
import { backend, type Observation } from '@/data';
import { allProducts, ingredient, recommendFor, useCatalogVersion } from '@/data/catalog';
import { mySymptoms, shampooMatch, VERDICT_TITLE, type MatchVerdict } from '@/domain/firstTrial';
import { TYPE_NAME } from '@/domain/scalpDegree';
import { symptomDegrees } from '@/domain/symptoms';
import { useSession } from '@/state/session';
import { color, palette, radius, space } from '@/theme/tokens';

const BG: Record<MatchVerdict, string> = { good: palette.lavender, ok: color.bg.subtle, poor: palette.pinkSubtle };
const INK: Record<MatchVerdict, string> = { good: palette.violet, ok: color.text.secondary, poor: palette.rose };

function Reason({ k, good }: { k: string; good: boolean }) {
  const ing = ingredient(k);
  return (
    <View style={s.reason}>
      <View style={[s.mark, { backgroundColor: good ? palette.lavender : palette.pinkSubtle }]}>
        {good ? <Icon name="check" size={14} color={palette.violet} /> : <Text variant="label" color={palette.rose} style={{ fontWeight: '800' }}>!</Text>}
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="bodyStrong">{ing?.name ?? k}</Text>
        <Text variant="caption" color={color.text.secondary}>{ing?.short ?? ''}</Text>
      </View>
    </View>
  );
}

/**
 * 첫 체험 4단계: 지금 쓰는 샴푸와 내 두피의 성분 궁합 (ADR 0013).
 * 가운데 정렬: 제품 → 캐릭터 → 판정 → 기준. 그 아래 도움(✓)·주의(!) 성분을 이름/설명 두 줄로.
 */
export default function Match() {
  useCatalogVersion();
  const { name } = useLocalSearchParams<{ name: string }>();
  const { profile } = useSession();
  const [latest, setLatest] = useState<Observation | null | undefined>(undefined);

  useEffect(() => {
    backend.listObservations(5).then((l) => setLatest(l.find((o) => o.status === 'done' && o.result) ?? null)).catch(() => setLatest(null));
  }, []);

  const product = allProducts().find((p) => p.name === name) ?? null;
  const type = latest?.result?.scalp_type ?? 'normal';
  const deg = symptomDegrees(latest?.result);
  const m = product
    ? shampooMatch(product, recommendFor(type).ingredientKeys, (k) => ingredient(k)?.symptoms ?? [], mySymptoms(deg, profile?.concerns?.[0]))
    : null;

  const verdict = m?.verdict ?? null;
  const helpfulN = m?.helpful.length ?? 0;
  const riskyN = m?.risky.length ?? 0;
  useEffect(() => {
    if (verdict) backend.track('shampoo_match', { verdict, helpful: helpfulN, risky: riskyN });
  }, [verdict, helpfulN, riskyN]);

  if (latest === undefined || !product || !m) {
    return <Screen><Text color={color.text.secondary}>{latest === undefined ? '살펴보는 중…' : '샴푸 정보를 찾지 못했어요.'}</Text></Screen>;
  }

  const startSame = () => router.replace({ pathname: '/experiments/new', params: { type: 'shampoo', title: product.name } });
  const seeIngredients = () => router.replace('/ingredients');
  const shortName = product.name.replace(product.brand, '').trim() || product.name;

  return (
    <Screen
      header={(
        <View style={s.top}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="뒤로" style={s.back}>
            <Icon name="chevron-left" />
          </Pressable>
          <StepDots step={4} />
        </View>
      )}
      footer={m.verdict === 'good' ? (
        <>
          <Button label="이 샴푸로 4주 확인하기" onPress={startSame} />
          <Button variant="ghost" label="도움 성분 더 보기" onPress={seeIngredients} />
        </>
      ) : (
        <>
          <Button label="도움 성분 든 샴푸 보기" onPress={seeIngredients} />
          <Button variant="ghost" label="지금 샴푸로 4주 확인하기" onPress={startSame} />
        </>
      )}>
      <View style={s.head}>
        <View style={s.chip}>
          <Text variant="caption" color={color.text.secondary} numberOfLines={1}>{`${product.brand} · ${shortName}`}</Text>
        </View>
        <View style={[s.circle, { backgroundColor: BG[m.verdict] }]}>
          <View style={{ marginBottom: -26 }}><LivelyCharacter type={type} size={150} /></View>
        </View>
        <Text style={s.verdict}>{VERDICT_TITLE[m.verdict]}</Text>
        <Text variant="body" color={INK[m.verdict]} style={{ fontWeight: '600' }}>{`${TYPE_NAME[type]} 두피 기준 · 성분으로 본 궁합`}</Text>
      </View>

      <View style={s.section}>
        <Text variant="headline">이유</Text>
        {m.helpful.map((k) => <Reason key={k} k={k} good />)}
        {m.risky.map((k) => <Reason key={k} k={k} good={false} />)}
        {!m.helpful.length && !m.risky.length && (
          <Text color={color.text.secondary}>내 두피에 도움 되는 성분도, 걸리는 주의 성분도 따로 없어요.</Text>
        )}
        <Text variant="caption" color={color.text.tertiary} style={{ marginTop: space.xs }}>진짜 맞는지는 4주 동안 찍은 기록으로 확인해요.</Text>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  top: { height: 44, justifyContent: 'center', paddingHorizontal: space.md },
  back: { position: 'absolute', left: space.md, zIndex: 1 },
  head: { alignItems: 'center', gap: space.sm, marginTop: space.sm },
  chip: { maxWidth: '100%', backgroundColor: color.bg.subtle, borderRadius: radius.full, paddingHorizontal: space.md, paddingVertical: 6 },
  circle: { width: 188, height: 188, borderRadius: 94, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden', marginTop: space.xs },
  verdict: { fontSize: 28, lineHeight: 36, fontWeight: '800', letterSpacing: -0.5, color: color.text.primary, textAlign: 'center', marginTop: space.xs },
  section: { gap: space.sm, marginTop: space.md },
  reason: { flexDirection: 'row', gap: space.sm, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1, borderColor: color.border.default, padding: space.sm },
  mark: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
