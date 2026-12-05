import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Doppel, type Expression } from '@/components/Doppel';
import { HAIR_OF } from '@/components/doppel/shapes';
import { Bubble, GUTTER, Stage, TextButton, Title, TopBar, useStageWidth } from '@/components/onboarding/kit';
import { WASH_BG, WashGame } from '@/components/onboarding/WashGame';
import { Button, Screen, Text } from '@/components/ui';
import { backend, type Observation } from '@/data';
import { allProducts, concernByKey, ingredient, STEP_KEYS, useCatalogVersion, type StepKey } from '@/data/catalog';
import { CONCERN_VERDICT_TITLE, concernMatch, STAR_CONCERN, type ConcernVerdict } from '@/domain/firstTrial';
import { isNoticeable, symptomDegrees } from '@/domain/symptoms';
import { goHome } from '@/state/firstCapture';
import { useSession } from '@/state/session';
import { palette, soft, space } from '@/theme/tokens';

const FACE: Record<ConcernVerdict, Expression> = { good: 'wink', clear: 'joy', missing: 'worry', irritant: 'worry', none: 'hello' };

/** 성분으로 판정하지 않는 고민(냄새·통증·가늘어짐 등)일 때 안내 */
const FALLBACK_TEXT: Record<string, string> = {
  habit: '샴푸 성분보다 감는 습관이 더 크게 영향을 줘요.',
  clinic: '아프거나 오래가면 피부과 상담을 권해요.',
  pharmacy: '약국에서 상담할 수 있는 제품이 따로 있어요.',
  record: '고민이 없다면 지금 샴푸로 기록부터 쌓아 봐요.',
};

function Row({ name, effect, tone }: { name: string; effect: string; tone?: string }) {
  return (
    <View style={s.row}>
      <Text variant="bodyStrong" style={{ fontSize: 16, flexShrink: 0 }}>{name}</Text>
      <Text variant="body" color={tone ?? soft.sub} style={{ flex: 1, textAlign: 'right' }}>{effect}</Text>
    </View>
  );
}

/**
 * 머리 감기기 → 고른 고민 기준으로 본 지금 샴푸의 성분 궁합 (Figma 26번 15-1~15-3, ADR 0013 개정).
 * 판정은 concernMatch(성분 사전 v0.3): 잘 맞아요 · 맞는 성분이 없어요 · 자극이 될 수 있어요 · 걸리는 자극 성분은 없어요 · 판단하지 않아요.
 */
export default function Match() {
  useCatalogVersion();
  const { name } = useLocalSearchParams<{ name: string }>();
  const { profile } = useSession();
  const width = useStageWidth();
  const [washed, setWashed] = useState(false);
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

  if (latest === undefined) return <View style={{ flex: 1, backgroundColor: soft.wash[0] }} />;
  if (!product || !m || !concern) {
    return <Screen footer={<Button label="다시 찾기" onPress={() => router.replace('/onboarding/shampoo')} />}><View style={{ height: space.xxxl }} /><Text variant="title2">샴푸 정보를 찾지 못했어요</Text></Screen>;
  }

  // 첫 체험은 여기서 끝이라 지나온 화면을 치우고, 홈 위에 기록 시작 화면을 연다 (뒤로 가면 홈)
  const startSame = () => {
    goHome();
    router.push({ pathname: '/experiments/new', params: { type: 'shampoo', title: product.name } });
  };
  const seeIngredients = () => router.push('/shampoos');
  const fallback = concern.fallback && (STEP_KEYS as string[]).includes(concern.fallback) ? (concern.fallback as StepKey) : null;
  const goodish = m.verdict === 'good' || m.verdict === 'clear';

  const nameOf = (k: string) => ingredient(k)?.name ?? k;
  const weak = m.weak.filter((k) => !m.irritants.includes(k));
  const caution = [...new Set([...m.irritants, ...m.weak])];
  const inBubbles = [...m.helpful, ...caution].slice(0, 4).map(nameOf);

  // 성분으로 판단하지 않는 고민이면 감기기를 건너뛴다 (거품 속에서 보여 줄 성분이 없다)
  if (!washed && m.verdict !== 'none') return <WashGame type={type} names={inBubbles} onDone={() => setWashed(true)} />;

  const wanted = m.verdict === 'missing' ? concern.ingredients.filter((i) => i.role === 'help').slice(0, 3).map((i) => i.key) : [];
  const hair = HAIR_OF[type];
  const hero = m.helpful.slice(0, 2).map(nameOf);
  return (
    <Stage scroll={false} background={WASH_BG} top={<TopBar step={3} />}>
      <Title size={28} sub={`고민 '${concern.label}' 기준`}>{CONCERN_VERDICT_TITLE[m.verdict]}</Title>
      <View style={s.scene}>
        {goodish && <View style={{ position: 'absolute', left: width * 0.04, top: 0 }}><Bubble size={hero[0] ? 98 : 56}>{hero[0] && <Text variant="caption" style={s.ing}>{hero[0]}</Text>}</Bubble></View>}
        {goodish && <View style={{ position: 'absolute', right: width * 0.05, top: -4 }}><Bubble size={hero[1] ? 92 : 40}>{hero[1] && <Text variant="caption" style={s.ing}>{hero[1]}</Text>}</Bubble></View>}
        <Doppel width={Math.min(width * 0.58, 220)} expr={FACE[m.verdict]} hair={goodish ? 'lean' : hair.style} colors={hair.colors} hop={1} shadow={0.28} />
      </View>
      <View style={s.sheet}>
        <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: space.md }} showsVerticalScrollIndicator={false}>
          {m.verdict === 'none' && <Text style={{ lineHeight: 24 }}>{`이 고민은 샴푸 성분만으로는 알 수 없어요.\n${FALLBACK_TEXT[concern.fallback ?? 'record'] ?? ''}`}</Text>}
          {m.helpful.map((k) => <Row key={k} name={nameOf(k)} effect={ingredient(k)?.short ?? ''} />)}
          {wanted.length > 0 && <Text variant="bodyStrong" style={{ fontSize: 16.5, marginBottom: 2 }}>이런 성분이 든 샴푸를 찾아보세요</Text>}
          {wanted.map((k) => <Row key={k} name={nameOf(k)} effect={ingredient(k)?.short ?? ''} />)}
          {m.irritants.map((k) => <Row key={k} name={nameOf(k)} effect={ingredient(k)?.short ?? '주의 성분'} tone={palette.rose} />)}
          {goodish && !caution.length && <Row name="주의 성분" effect="없어요" />}
          {m.verdict !== 'none' && (
            <Text variant="caption" color={soft.sub}>
              {weak.length ? `참고로 이런 성분도 들어 있어요.\n${weak.map(nameOf).join(', ')}\n성분으로만 본 궁합이에요.` : '성분으로만 본 궁합이에요.'}
            </Text>
          )}
        </ScrollView>
        <View style={{ paddingTop: space.xs }}>
          <Button label={goodish ? '이 샴푸로 기록 시작하기' : '지금 샴푸로 기록 시작하기'} onPress={startSame} />
          {goodish ? <TextButton label="기록은 나중에" onPress={goHome} />
            : m.verdict === 'none' ? (fallback ? <TextButton label="다른 방법 보기" onPress={() => router.push(`/step/${fallback}`)} /> : <TextButton label="기록은 나중에" onPress={goHome} />)
              : <TextButton label="도움되는 성분 더 보기" onPress={seeIngredients} />}
        </View>
      </View>
    </Stage>
  );
}

const s = StyleSheet.create({
  scene: { flex: 1, minHeight: 170, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 26 },
  // 화면 아래 끝까지 흰 면으로 (Stage의 아래 여백만큼 내려 채운다)
  sheet: { maxHeight: '56%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 34, borderTopRightRadius: 34, paddingHorizontal: GUTTER + 4, paddingTop: 28, paddingBottom: 60, marginBottom: -80 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  ing: { fontWeight: '700', textAlign: 'center', paddingHorizontal: 10, lineHeight: 18 },
});
