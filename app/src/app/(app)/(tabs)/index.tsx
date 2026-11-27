import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { MULTI_SPOT } from '@/capture/spots';
import { openCapture } from '@/capture/openCapture';
import { LivelyCharacter } from '@/components/Art';
import { ChangeCard } from '@/components/home/ChangeCard';
import { HomeHero } from '@/components/home/HomeHero';
import { StepCards } from '@/components/home/StepCards';
import { SymptomCard } from '@/components/home/SymptomCard';
import { Button, Screen, Text } from '@/components/ui';
import { backend, type Experiment, type Observation } from '@/data';
import { useCatalogVersion } from '@/data/catalog';
import { experimentProgress, toLocalDateString } from '@/domain/experiment';
import { daysSince } from '@/domain/format';
import { symptomDegrees, symptomSteps } from '@/domain/symptoms';
import { color, palette, radius, space } from '@/theme/tokens';

/**
 * 홈 = 지금 내 두피 (Figma 16번 X1 v5, 2026-11-25):
 * 보라 구간(유형·오늘 상태·이번 주 7칸) → 오늘 두피(증상 막대·지난번 대비 ±) → 해보기 카드 → 단계 안내.
 * 지난 기록·바꾼 기간은 기록 탭.
 */
export default function Home() {
  const [list, setList] = useState<Observation[] | null>(null);
  const [exps, setExps] = useState<Experiment[]>([]);
  useCatalogVersion();

  useFocusEffect(
    useCallback(() => {
      backend.listObservations(50).then(setList).catch(() => setList([]));
      backend.listExperiments().then(setExps).catch(() => {});
    }, []),
  );

  const done = (list ?? []).filter((o) => o.status === 'done' && o.result);
  const latest = done[0] ?? null;
  const hasLatest = latest != null;

  // 보라 구간 위에서는 상태 표시줄 글자를 흰색으로
  useFocusEffect(
    useCallback(() => {
      if (!hasLatest) return;
      setStatusBarStyle('light');
      return () => setStatusBarStyle('dark');
    }, [hasLatest]),
  );

  if (list && !latest) {
    return (
      <Screen>
        <View style={s.firstHero}><LivelyCharacter type="normal" size={200} /></View>
        <Text variant="title1">{'첫 두피 기록을\n남겨볼까요?'}</Text>
        <Text color={color.text.secondary}>{MULTI_SPOT ? '현미경을 연결하고 머리 다섯 곳을 차례로 찍어요. 몇 곳만 찍고 멈춰도 돼요.' : '현미경을 연결하고 정수리 한 곳을 찍으면 돼요. 1분이면 끝나요.'}</Text>
        <Button label="두피 찍기" icon="camera" onPress={openCapture} />
      </Screen>
    );
  }
  if (!latest) return <Screen><View /></Screen>;

  const type = latest.result?.scalp_type ?? 'normal';
  const deg = symptomDegrees(latest.result);
  const prev = (latest.prev_observation_id ? done.find((o) => o.id === latest.prev_observation_id) : done[1]) ?? null;
  const steps = prev ? symptomSteps(symptomDegrees(prev.result), deg) : {};

  const running = exps.find((e) => e.status === 'running') ?? null;
  const progress = running ? experimentProgress(running) : null;
  const shotToday = daysSince(latest.created_at) === 0;
  const nextShoot = progress
    ? progress.isShootDay && !shotToday ? toLocalDateString(new Date()) : progress.nextShootDate ? toLocalDateString(progress.nextShootDate) : null
    : null;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.bg.canvas }} contentContainerStyle={{ paddingBottom: space.xl }}>
      <HomeHero type={type} deg={deg} observations={done} nextShoot={nextShoot} />
      <View style={s.body}>
        <SymptomCard deg={deg} steps={steps} onPress={() => router.push(`/report/${latest.id}`)} />
        <ChangeCard running={running} />
        <StepCards experiments={exps} scalpType={type} />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  firstHero: { alignItems: 'center', backgroundColor: palette.lavender, borderRadius: radius.xl, paddingTop: space.lg, marginTop: space.md, overflow: 'hidden' },
  body: { paddingHorizontal: space.lg, paddingTop: 20, gap: 20 },
});
