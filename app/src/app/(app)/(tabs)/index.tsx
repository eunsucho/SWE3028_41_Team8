import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { MULTI_SPOT } from '@/capture/spots';
import { openCapture } from '@/capture/openCapture';
import { LivelyCharacter } from '@/components/Art';
import { ChangeCard } from '@/components/home/ChangeCard';
import { HomeHero } from '@/components/home/HomeHero';
import { MonthCard } from '@/components/home/MonthCard';
import { MonthlyChangeCard } from '@/components/home/MonthlyChangeCard';
import { SymptomCard } from '@/components/home/SymptomCard';
import { Button, Screen, Text } from '@/components/ui';
import { backend, type Experiment, type Observation } from '@/data';
import { useCatalogVersion } from '@/data/catalog';
import { chartSymptom } from '@/domain/detail';
import { displayDegrees, symptomChanges } from '@/domain/symptoms';
import { color, palette, radius, space } from '@/theme/tokens';

/**
 * 홈 = 지금 상태 + 월별 변화 (Figma 19번 H1, 2026-11-29. 측정 기준 = 한 달):
 * 보라 구간(유형·오늘 한 줄·캐릭터) → 오늘 두피(증상 막대·지난번 대비 ±) → 쓰는 제품(그림)
 * → 월별 변화(한 달 평균 꺾은선) → 한 달 달력(바꾼 기간·이번 주/달 횟수). 단계 안내는 상세 탭으로 옮김.
 * 순서는 11/29 피드백으로 시안에서 바꿈 (쓰는 제품을 위로, 달력을 맨 아래로).
 */
export default function Home() {
  const [list, setList] = useState<Observation[] | null>(null);
  const [exps, setExps] = useState<Experiment[]>([]);
  useCatalogVersion();

  useFocusEffect(
    useCallback(() => {
      backend.listObservations(150).then(setList).catch(() => setList([]));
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
        <Text variant="title1">{'내 두피,\n처음 찍어볼까요?'}</Text>
        <Text>{MULTI_SPOT ? '두피 상태는 자리마다 달라요.\n정수리부터 뒤통수까지 다섯 곳을 살펴서 두피 전체를 점검해 드릴게요.' : '현미경으로 정수리 한 곳만 찍으면 돼요.\n1분이면 끝나요.'}</Text>
        <Button label="두피 찍기" icon="camera" onPress={openCapture} />
      </Screen>
    );
  }
  if (!latest) return <Screen><View /></Screen>;

  const type = latest.result?.scalp_type ?? 'normal';
  const deg = displayDegrees(latest.result);
  const prev = (latest.prev_observation_id ? done.find((o) => o.id === latest.prev_observation_id) : done[1]) ?? null;
  const changes = prev ? symptomChanges(displayDegrees(prev.result), deg) : {};

  const running = exps.find((e) => e.status === 'running') ?? null;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.bg.subtle }} contentContainerStyle={{ paddingBottom: space.xl }}>
      <HomeHero type={type} deg={deg} />
      <View style={s.body}>
        <SymptomCard deg={deg} changes={changes} onPress={() => router.push({ pathname: '/detail', params: { id: latest.id } })} />
        <ChangeCard running={running} />
        <MonthlyChangeCard observations={done} symptom={chartSymptom(deg, type)} />
        <MonthCard observations={list ?? []} experiments={exps} />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  firstHero: { alignItems: 'center', backgroundColor: palette.lavender, borderRadius: radius.xl, paddingTop: space.lg, marginTop: space.md, overflow: 'hidden' },
  body: { paddingHorizontal: space.lg, paddingTop: 16, gap: 14 },
});
