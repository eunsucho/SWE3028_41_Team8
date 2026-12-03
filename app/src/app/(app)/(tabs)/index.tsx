import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openCapture } from '@/capture/openCapture';
import { Doppel } from '@/components/Doppel';
import { ChangeCard } from '@/components/home/ChangeCard';
import { DoppelCard } from '@/components/home/DoppelCard';
import { MonthCard } from '@/components/home/MonthCard';
import { MonthlyChangeCard } from '@/components/home/MonthlyChangeCard';
import { ReminderRow } from '@/components/home/ReminderRow';
import { SymptomSummaryCard } from '@/components/home/SymptomSummary';
import { Room, Stage, useStageWidth } from '@/components/onboarding/kit';
import { Button, Text } from '@/components/ui';
import { backend, type Experiment, type Observation } from '@/data';
import { useCatalogVersion } from '@/data/catalog';
import { chartSymptom } from '@/domain/detail';
import { TYPE_NAME } from '@/domain/scalpDegree';
import { displayDegrees, isSevere, symptomChanges } from '@/domain/symptoms';
import { useSession } from '@/state/session';
import { palette, soft, space } from '@/theme/tokens';

/**
 * 홈 = 내 두플갱어 + 지금 상태 + 월별 변화 (Figma 26번 16, 12/3).
 * 유형 장면 카드 → 증상 요약(하나 크게 + 나머지 작게, 지난번 대비 개선·악화) → 쓰는 제품 → 촬영 알림 → 월별 변화 → 한 달 달력.
 */
export default function Home() {
  const [list, setList] = useState<Observation[] | null>(null);
  const [exps, setExps] = useState<Experiment[]>([]);
  useCatalogVersion();
  const { profile } = useSession();
  const insets = useSafeAreaInsets();
  const width = useStageWidth();

  useFocusEffect(
    useCallback(() => {
      backend.listObservations(150).then(setList).catch(() => setList([]));
      backend.listExperiments().then(setExps).catch(() => {});
    }, []),
  );

  const done = (list ?? []).filter((o) => o.status === 'done' && o.result);
  const latest = done[0] ?? null;
  const name = profile?.nickname?.trim();
  const title = <Text style={s.title}>{name || '내 두플갱어'}</Text>;

  if (list && !latest) {
    return (
      <Stage top={<View style={{ paddingTop: space.lg, paddingBottom: space.sm }}>{title}</View>} footer={
        <>
          <Text variant="label" color={soft.sub} style={{ textAlign: 'center', marginBottom: space.sm }}>준비물  USB 두피 현미경 · 1분</Text>
          <Button label="첫 촬영 하기" onPress={openCapture} />
        </>
      }>
        <Room style={{ marginHorizontal: 32, flexGrow: 1, minHeight: 260, maxHeight: 400, boxShadow: soft.deepShadow }} floor={84} char={<Doppel width={224} blank expr="calm" shadow={0.36} />} />
        <View style={{ alignItems: 'center', gap: 4, paddingVertical: space.xl }}>
          <Text variant="title2" style={{ letterSpacing: -0.8 }}>아직 머리카락이 없어요</Text>
          <Text color={soft.sub}>두피를 찍으면 유형에 맞는 색으로 나요.</Text>
        </View>
      </Stage>
    );
  }
  if (!latest) return <View style={{ flex: 1, backgroundColor: soft.page }} />;

  const type = latest.result?.scalp_type ?? 'normal';
  const deg = displayDegrees(latest.result);
  const prev = (latest.prev_observation_id ? done.find((o) => o.id === latest.prev_observation_id) : done[1]) ?? null;
  const changes = prev ? symptomChanges(displayDegrees(prev.result), deg) : {};

  const running = exps.find((e) => e.status === 'running') ?? null;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: soft.page }} contentContainerStyle={{ paddingTop: insets.top + space.lg, paddingBottom: space.xl, width: '100%', maxWidth: 440, alignSelf: 'center' }}>
      {title}
      <Text style={s.type}>{type === 'normal' ? '양호한 두피' : `${TYPE_NAME[type]} 두피`}</Text>
      <View style={s.body}>
        <DoppelCard greasy={isSevere(deg.oil)} type={type} width={width - space.lg * 2} />
        <SymptomSummaryCard deg={deg} changes={changes} onPress={() => router.push({ pathname: '/detail', params: { id: latest.id } })} />
        <ChangeCard running={running} />
        <ReminderRow />
        <MonthlyChangeCard observations={done} symptom={chartSymptom(deg, type)} />
        <MonthCard observations={list ?? []} experiments={exps} />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 30, lineHeight: 40, fontWeight: '700', letterSpacing: -1.2, color: palette.ink, paddingHorizontal: 28 },
  type: { fontSize: 15, lineHeight: 22, fontWeight: '500', letterSpacing: -0.4, color: palette.ink, paddingHorizontal: 28 },
  body: { paddingHorizontal: space.lg, paddingTop: space.lg, gap: 16 },
});
