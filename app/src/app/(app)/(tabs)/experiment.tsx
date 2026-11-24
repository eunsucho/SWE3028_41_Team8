import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Illustration, ILLUS_OF, type ILLUS } from '@/components/Art';
import { ExperimentFlipCard } from '@/components/ExperimentCard';
import { StampCalendar } from '@/components/Stamps';
import { Button, Pill, Screen, SectionGap, Text } from '@/components/ui';
import { backend, type ChangeType, type Experiment, type ExperimentDetail } from '@/data';
import { findProduct, recommendFor, STEP_KEYS, useCatalogVersion, type StepKey } from '@/data/catalog';
import { formatShortDate, parseLocalDate } from '@/domain/experiment';
import type { ScalpType } from '@/domain/scalpType';
import { color, palette, radius, space } from '@/theme/tokens';

const STEPS: { key: StepKey; title: string; desc: string; art: keyof typeof ILLUS }[] = [
  { key: 'habit', title: '습관', desc: '감는 습관 바꾸기', art: 'dryer' },
  { key: 'ingredient', title: '성분', desc: '샴푸 바꾸기', art: 'dropper' },
  { key: 'pharmacy', title: '약국', desc: '약사에게 물어보기', art: 'pharmacy' },
  { key: 'clinic', title: '피부과', desc: '피부과 가보기', art: 'stethoscope' },
];
const STEP_OF: Record<ChangeType, StepKey> = { habit: 'habit', shampoo: 'ingredient', add_product: 'ingredient', custom: 'ingredient' };
const CARD_W = 196;
const GAP = 14;

export default function ExperimentTab() {
  const [list, setList] = useState<Experiment[] | null>(null);
  const [detail, setDetail] = useState<ExperimentDetail | null>(null);
  const [scalpType, setScalpType] = useState<ScalpType | null>(null);
  useCatalogVersion();

  useFocusEffect(
    useCallback(() => {
      backend.listExperiments().then((l) => {
        setList(l);
        const run = l.find((e) => e.status === 'running');
        if (run) backend.getExperimentDetail(run.id).then(setDetail).catch(() => setDetail(null));
        else setDetail(null);
      }).catch(() => setList([]));
      backend.listObservations(20).then((l) => setScalpType(l.find((o) => o.status === 'done' && o.result?.scalp_type)?.result?.scalp_type ?? null)).catch(() => {});
    }, []),
  );

  const running = list?.find((e) => e.status === 'running') ?? null;
  const past = list?.filter((e) => e.status !== 'running') ?? [];
  const lastDone = detail?.observations.filter((o) => o.status === 'done' && o.result).slice(-1)[0];
  const focus = recommendFor(lastDone?.result?.scalp_type ?? scalpType).focus[0];
  // 유형별 추천 (Supabase recommendations 표): 처음 권하는 단계와 한 줄
  const rec = recommendFor(scalpType);
  const startIndex = STEP_KEYS.indexOf(rec.startStep);

  const doneSteps = new Set(past.map((e) => STEP_OF[e.change_type]));
  const nowStep = running ? STEP_OF[running.change_type] : null;
  const currentIndex = nowStep ? STEPS.findIndex((s) => s.key === nowStep) : Math.max(startIndex, doneSteps.has('habit') ? 1 : 0);

  function openStep(k: StepKey) {
    if (k === 'habit') router.push({ pathname: '/experiments/new', params: { type: 'habit' } });
    else if (k === 'ingredient') router.push({ pathname: '/experiments/new', params: { type: 'shampoo' } });
    else router.push(`/step/${k}`);
  }

  return (
    <Screen>
      <View style={{ height: space.md }} />
      <Text variant="title1">해보기</Text>

      {running ? (
        <>
          <ExperimentFlipCard exp={running} detail={detail} product={findProduct(running.product_name)} focus={focus} />
          {detail && (
            <>
              <Text variant="headline" style={{ marginTop: space.xs }}>찍은 날</Text>
              <StampCalendar start={running.start_at} end={running.end_at} observations={detail.observations} />
            </>
          )}
        </>
      ) : list ? (
        <View style={s.empty}>
          <Illustration name="shampoo" size={180} />
          <Text variant="title2" style={{ textAlign: 'center' }}>{'샴푸나 습관을 바꿨다면\n4주 동안 비교해 봐요'}</Text>
          <Text color={color.text.secondary} style={{ textAlign: 'center' }}>시작한 날 사진을 기준으로, 같은 조건에서 찍은 기록끼리 비교해요.</Text>
          <Button label="새로 해보기" onPress={() => router.push('/experiments/new')} style={{ alignSelf: 'stretch' }} />
        </View>
      ) : null}

      <View style={{ height: space.lg }} />
      <Text variant="title2">이렇게 하나씩 해봐요</Text>
      <Text variant="caption" color={color.text.secondary} style={{ marginTop: -space.sm }}>
        {scalpType && !nowStep ? rec.message : '4주 해보고 그대로면 다음 단계로 넘어가요'}
      </Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg }}
        contentOffset={{ x: Math.max(0, currentIndex * (CARD_W + GAP) - 40), y: 0 }}>
        <View>
          {/* 번호를 이은 줄: 해본 단계는 실선, 남은 단계는 점선 */}
          <View style={s.track}>
            {STEPS.map((st, i) => {
              const done = doneSteps.has(st.key) && st.key !== nowStep;
              const now = st.key === nowStep || (!nowStep && i === currentIndex);
              return (
                <View key={st.key} style={{ width: CARD_W + (i < STEPS.length - 1 ? GAP : 0), flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ width: CARD_W / 2 - 16 }} />
                  <View style={[s.node, done ? s.nodeDone : now ? s.nodeNow : s.nodeNext]}>
                    <Text variant="label" color={done || now ? '#FFFFFF' : color.text.secondary} style={{ fontWeight: '700' }}>{done ? '✓' : String(i + 1)}</Text>
                  </View>
                  {i < STEPS.length - 1 && (
                    <View style={[s.link, { borderStyle: done ? 'solid' : 'dashed', borderColor: done ? palette.violetSoft : color.border.default }]} />
                  )}
                </View>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', gap: GAP, marginTop: space.sm }}>
            {STEPS.map((st, i) => {
              const done = doneSteps.has(st.key) && st.key !== nowStep;
              const now = st.key === nowStep;
              const status = now ? '하는 중' : done ? '해봤어요' : st.key === 'clinic' ? '필요하면' : '다음';
              return (
                <Pressable key={st.key} onPress={() => openStep(st.key)} accessibilityRole="button"
                  style={[s.step, now && { backgroundColor: palette.lavender, borderColor: palette.violetSoft, borderWidth: 2 }]}>
                  <Illustration name={st.art} size={120} style={{ alignSelf: 'center', opacity: !now && !done && i > currentIndex ? 0.6 : 1 }} />
                  <Text variant="micro" color={now ? palette.violet : color.text.secondary}>{`${i + 1}단계`}</Text>
                  <Text variant="title2" color={!now && !done && i > currentIndex ? color.text.secondary : color.text.primary}>{st.title}</Text>
                  <Text variant="caption" color={color.text.secondary}>{st.desc}</Text>
                  <View style={{ marginTop: space.xs }}>
                    <Pill label={status} bg={now ? palette.violet : color.bg.subtle} fg={now ? '#FFFFFF' : color.text.secondary} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {past.length > 0 && (
        <>
          <SectionGap />
          <Text variant="title2">해본 것</Text>
          {past.map((e) => (
            <Pressable key={e.id} onPress={() => router.push(`/experiments/${e.id}`)} accessibilityRole="button" style={s.done}>
              <View style={s.thumb}><Illustration name={ILLUS_OF[e.change_type]} size={56} /></View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong" numberOfLines={1}>{e.product_name || e.title}</Text>
                <Text variant="caption" color={color.text.secondary}>
                  {`${formatShortDate(parseLocalDate(e.start_at))} ~ ${formatShortDate(parseLocalDate(e.end_at))}`}
                </Text>
              </View>
              <Text variant="label" color={color.text.tertiary}>결과 ›</Text>
            </Pressable>
          ))}
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  empty: { alignItems: 'center', gap: space.sm, padding: space.lg, borderRadius: radius.xl, borderWidth: 1, borderColor: color.border.default },
  track: { flexDirection: 'row', alignItems: 'center', height: 36 },
  node: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  nodeDone: { backgroundColor: palette.violetSoft },
  nodeNow: { backgroundColor: palette.violet, borderWidth: 4, borderColor: 'rgba(122,98,232,0.25)', width: 38, height: 38, borderRadius: 19 },
  nodeNext: { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: color.border.default },
  link: { flex: 1, height: 0, borderTopWidth: 2, marginHorizontal: 6 },
  step: { width: CARD_W, borderRadius: radius.lg, borderWidth: 1, borderColor: color.border.default, padding: space.md, gap: 2, backgroundColor: '#FFFFFF' },
  done: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: color.bg.subtle, borderRadius: radius.lg, padding: space.sm },
  thumb: { width: 64, height: 64, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
});
