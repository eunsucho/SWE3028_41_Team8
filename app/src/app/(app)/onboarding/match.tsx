import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { LivelyCharacter } from '@/components/Art';
import { Icon } from '@/components/Icon';
import { StepDots } from '@/components/onboarding/StepDots';
import { Button, Screen, Text } from '@/components/ui';
import { backend, type Observation } from '@/data';
import { allProducts, concernByKey, ingredient, STEP_KEYS, useCatalogVersion, type StepKey } from '@/data/catalog';
import { CONCERN_VERDICT_TITLE, concernMatch, STAR_CONCERN, type ConcernVerdict } from '@/domain/firstTrial';
import { isNoticeable, symptomDegrees } from '@/domain/symptoms';
import { useSession } from '@/state/session';
import { color, palette, radius, space } from '@/theme/tokens';

const BG: Record<ConcernVerdict, string> = {
  good: palette.lavender, clear: palette.lavender, missing: color.bg.subtle, irritant: palette.pinkSubtle, none: color.bg.subtle,
};
const INK: Record<ConcernVerdict, string> = {
  good: palette.violet, clear: palette.violet, missing: color.text.secondary, irritant: palette.rose, none: color.text.secondary,
};

/** 성분으로 판정하지 않는 고민(냄새·통증·가늘어짐 등)일 때 안내 */
const FALLBACK_TEXT: Record<string, string> = {
  habit: '샴푸 성분보다 감는 습관이 더 크게 영향을 줘요.',
  clinic: '아프거나 오래가면 피부과 상담을 권해요.',
  pharmacy: '약국에서 상담할 수 있는 제품이 따로 있어요.',
  record: '고민이 없다면 지금 샴푸로 기록부터 쌓아 봐요.',
};

function Reason({ k, kind }: { k: string; kind: 'help' | 'strong' | 'weak' }) {
  const ing = ingredient(k);
  const good = kind === 'help';
  const sub = kind === 'help' ? `${ing?.short ?? ''} · 내 고민에 도움` : kind === 'weak' ? `${ing?.short ?? ''} · 참고` : ing?.short ?? '';
  return (
    <View style={s.reason}>
      <View style={[s.mark, { backgroundColor: good ? palette.lavender : palette.pinkSubtle }]}>
        {good ? <Icon name="check" size={14} color={palette.violet} /> : <Text variant="label" color={palette.rose} style={{ fontWeight: '800' }}>!</Text>}
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="bodyStrong">{ing?.name ?? k}</Text>
        <Text variant="caption" color={color.text.secondary}>{sub}</Text>
      </View>
    </View>
  );
}

/**
 * 첫 체험 4단계 W4: 고른 고민 기준으로 본 지금 샴푸의 성분 궁합 (Figma 16번 첫 체험 v3, ADR 0013 개정).
 * 판정은 concernMatch(성분 사전 v0.3): 잘 맞아요 · 맞는 성분이 없어요 · 자극이 될 수 있어요 · 걸리는 자극 성분은 없어요 · 판단하지 않아요.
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
  // 예전(v2) 고민 키가 남아 있으면 이 유형의 대표 고민으로
  const concern = concernByKey(profile?.concerns?.[0]) ?? concernByKey(STAR_CONCERN[type]) ?? null;
  const m = product && concern
    ? concernMatch(product, concern, { strength: (k) => ingredient(k)?.strength, hasDandruff: isNoticeable(deg.dandruff) })
    : null;

  const verdict = m?.verdict ?? null;
  const helpfulN = m?.helpful.length ?? 0;
  const cautionN = (m?.irritants.length ?? 0) + (m?.weak.length ?? 0);
  const concernKey = concern?.key ?? null;
  useEffect(() => {
    if (verdict) backend.track('shampoo_match', { verdict, concern: concernKey, helpful: helpfulN, caution: cautionN });
  }, [verdict, concernKey, helpfulN, cautionN]);

  if (latest === undefined || !product || !m || !concern) {
    return <Screen><Text color={color.text.secondary}>{latest === undefined ? '살펴보는 중…' : '샴푸 정보를 찾지 못했어요.'}</Text></Screen>;
  }

  const startSame = () => router.replace({ pathname: '/experiments/new', params: { type: 'shampoo', title: product.name } });
  const seeIngredients = () => router.replace('/ingredients');
  const shortName = product.name.replace(product.brand, '').trim() || product.name;
  const fallback = concern.fallback && (STEP_KEYS as string[]).includes(concern.fallback) ? (concern.fallback as StepKey) : null;
  const goodish = m.verdict === 'good' || m.verdict === 'clear';

  const footer = goodish ? (
    <>
      <Button label="이 샴푸로 4주 확인하기" onPress={startSame} />
      <Button variant="ghost" label="도움 성분 더 보기" onPress={seeIngredients} />
    </>
  ) : m.verdict === 'none' ? (
    <>
      <Button label="지금 샴푸로 4주 확인하기" onPress={startSame} />
      {fallback && <Button variant="ghost" label="무엇을 해 보면 좋을지 보기" onPress={() => router.push(`/step/${fallback}`)} />}
    </>
  ) : (
    <>
      <Button label="도움 성분 든 샴푸 보기" onPress={seeIngredients} />
      <Button variant="ghost" label="지금 샴푸로 4주 확인하기" onPress={startSame} />
    </>
  );

  return (
    <Screen footer={footer}>
      <View style={[s.hero, { backgroundColor: BG[m.verdict] }]}>
        <View style={s.top}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="뒤로" style={s.back}>
            <Icon name="chevron-left" />
          </Pressable>
          <StepDots step={4} tint={INK[m.verdict]} />
        </View>

        <View style={s.pair}>
          <View style={s.tile}>
            <Text variant="micro" color={color.text.secondary} numberOfLines={1}>{product.brand}</Text>
            <Text variant="caption" style={{ fontWeight: '700', textAlign: 'center' }} numberOfLines={3}>{shortName}</Text>
          </View>
          <Text style={[s.times, { color: INK[m.verdict] }]}>×</Text>
          <View style={[s.tile, { justifyContent: 'flex-end', paddingBottom: 0 }]}>
            <View style={{ marginBottom: -18 }}><LivelyCharacter type={type} size={100} /></View>
          </View>
        </View>

        <Text style={s.verdict}>{CONCERN_VERDICT_TITLE[m.verdict]}</Text>
        <Text variant="caption" color={INK[m.verdict]} style={{ fontWeight: '600', textAlign: 'center' }}>{`내 고민: ${concern.label} · 성분 기준`}</Text>
        {m.verdict !== 'none' && (
          <View style={s.counts}>
            <View style={s.count}><Text variant="caption" color={color.text.secondary}>도움 성분</Text><Text variant="bodyStrong" color={palette.violet}>{` ${helpfulN}`}</Text></View>
            <View style={s.count}><Text variant="caption" color={color.text.secondary}>주의 성분</Text><Text variant="bodyStrong" color={palette.rose}>{` ${cautionN}`}</Text></View>
          </View>
        )}
      </View>

      <View style={s.section}>
        {m.helpful.map((k) => <Reason key={`h-${k}`} k={k} kind="help" />)}
        {m.irritants.map((k) => <Reason key={`s-${k}`} k={k} kind="strong" />)}
        {m.weak.filter((k) => !m.irritants.includes(k)).map((k) => <Reason key={`w-${k}`} k={k} kind="weak" />)}
        {m.verdict === 'none' && (
          <Text color={color.text.secondary}>{`이 고민은 샴푸 성분으로 판단하지 않아요. ${FALLBACK_TEXT[concern.fallback ?? 'record'] ?? ''}`}</Text>
        )}
        {m.verdict !== 'none' && !m.helpful.length && !cautionN && (
          <Text color={color.text.secondary}>이 고민에 도움 되는 성분도, 걸리는 주의 성분도 따로 없어요.</Text>
        )}
        <Text variant="caption" color={color.text.tertiary} style={{ marginTop: space.xs }}>성분이 들었는지만 본 궁합이에요. 진짜 맞는지는 4주 동안 찍은 기록으로 확인해요.</Text>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: { marginHorizontal: -space.lg, paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.sm, alignItems: 'center',
    borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl },
  top: { alignSelf: 'stretch', height: 44, justifyContent: 'center' },
  back: { position: 'absolute', left: 0, zIndex: 1 },
  pair: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  tile: { width: 108, height: 108, borderRadius: radius.lg, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', padding: space.xs, gap: 2, overflow: 'hidden' },
  times: { fontSize: 28, fontWeight: '300' },
  verdict: { fontSize: 28, lineHeight: 36, fontWeight: '800', letterSpacing: -0.5, color: color.text.primary, textAlign: 'center', marginTop: space.xs },
  counts: { flexDirection: 'row', gap: space.xs, alignSelf: 'stretch' },
  count: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 40, borderRadius: radius.full, backgroundColor: '#FFFFFF' },
  section: { gap: space.sm, marginTop: space.sm },
  reason: { flexDirection: 'row', gap: space.sm, alignItems: 'center', paddingVertical: space.xs },
  mark: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
