import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { RunningExperimentCard } from '@/components/RunningExperimentCard';
import { Button, Card, Screen, Text } from '@/components/ui';
import { backend, type Experiment, type Observation } from '@/data';
import { experimentProgress } from '@/domain/experiment';
import { daysSince, formatDate } from '@/domain/format';
import { recordHeadline } from '@/domain/report';
import { color, space } from '@/theme/tokens';

export default function Home() {
  const [latest, setLatest] = useState<Observation | null>(null);
  const [latestPrev, setLatestPrev] = useState<Observation | null>(null);
  const [count, setCount] = useState(0);
  const [running, setRunning] = useState<Experiment | null>(null);

  useFocusEffect(
    useCallback(() => {
      backend.listObservations(50).then((list) => {
        setCount(list.length);
        const done = list.find((o) => o.status === 'done') ?? null;
        setLatest(done);
        setLatestPrev(done ? list.find((o) => o.id === done.prev_observation_id) ?? null : null);
      });
      backend.listExperiments().then((list) => setRunning(list.find((e) => e.status === 'running') ?? null)).catch(() => {});
    }, []),
  );

  const days = latest ? daysSince(latest.created_at) : null;
  // 촬영일이어도 오늘 이미 찍었으면 "기록하는 날" 대신 "오늘 기록을 남겼어요"
  const shotToday = latest ? daysSince(latest.created_at) === 0 : false;
  const shootDay = running && !shotToday ? experimentProgress(running).isShootDay : false;

  const title = running && shootDay
    ? `오늘은\n'${running.title}'\n기록하는 날이에요`
    : !latest
      ? '첫 두피 기록을\n남겨볼까요?'
      : days === 0
        ? '오늘 기록을\n남겼어요'
        : `마지막 기록 후\n${days}일 지났어요`;

  return (
    <Screen>
      <View style={{ height: space.xl }} />
      <Text variant="caption" color={color.text.secondary}>두피로그</Text>
      <Text variant="title1">{title}</Text>
      <Text color={color.text.secondary}>
        {latest || running ? '같은 조건에서 꾸준히 찍을수록 변화가 정확해져요.' : '현미경을 연결하고 정수리 한 곳을 찍으면 돼요. 1분이면 끝나요.'}
      </Text>
      <Button label="두피 촬영하기" icon="camera"
        onPress={() => router.push(running ? { pathname: '/capture/guide', params: { experimentId: running.id } } : '/capture/guide')} />

      {running && <RunningExperimentCard exp={running} />}

      {latest && (
        <Pressable onPress={() => router.push(`/report/${latest.id}`)} accessibilityRole="button">
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text variant="caption" color={color.text.secondary}>{`최근 결과 · ${formatDate(latest.created_at)}`}</Text>
              <Icon name="chevron-right" size={18} color={color.text.tertiary} />
            </View>
            <Text variant="headline">{recordHeadline(latest, latestPrev?.result)}</Text>
          </Card>
        </Pressable>
      )}

      {!running && (
        <Pressable onPress={() => router.push('/experiments/new')} accessibilityRole="button">
          <Card tone="subtle">
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text variant="caption" color={color.text.secondary}>실험 모드</Text>
              <Icon name="chevron-right" size={18} color={color.text.tertiary} />
            </View>
            <Text variant="headline">샴푸를 바꿨다면, 4주 동안 비교해 보세요</Text>
            <Text variant="caption" color={color.text.secondary}>
              시작일 사진을 기준으로 같은 조건의 기록끼리 비교해, 무엇이 달라졌는지 알려드려요.
            </Text>
          </Card>
        </Pressable>
      )}

      {count > 0 && (
        <Text variant="caption" color={color.text.tertiary} style={{ textAlign: 'center' }}>{`지금까지 ${count}번 기록했어요`}</Text>
      )}
    </Screen>
  );
}
