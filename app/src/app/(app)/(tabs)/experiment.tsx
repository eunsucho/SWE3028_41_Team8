import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, Card, Divider, Screen, Text } from '@/components/ui';
import { backend, type Experiment } from '@/data';
import { RunningExperimentCard } from '@/components/RunningExperimentCard';
import { formatShortDate, parseLocalDate } from '@/domain/experiment';
import { color, space } from '@/theme/tokens';

const STEPS = [
  ['시작', '바꾼 제품이나 습관을 적고, 오늘 같은 자리를 두 번 찍어 기준으로 삼아요.'],
  ['기록', '정한 요일마다 감은 지 비슷한 시간에 찍어요. 주 2번이면 충분해요.'],
  ['결과', '시작할 때와 비교해 무엇이 좋아지고 나빠졌는지, 어떤 기록이 근거인지 보여드려요.'],
] as const;

export default function ExperimentTab() {
  const [list, setList] = useState<Experiment[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      backend.listExperiments().then(setList).catch(() => setList([]));
    }, []),
  );

  const running = list?.find((e) => e.status === 'running');
  const past = list?.filter((e) => e.status !== 'running') ?? [];

  return (
    <Screen>
      <View style={{ height: space.xl }} />
      <Text variant="title1">실험</Text>

      {running ? (
        <RunningExperimentCard exp={running} />
      ) : (
        list && (
          <>
            <Text variant="title2">{'바꾼 샴푸가\n효과 있는지 확인해요'}</Text>
            <Text color={color.text.secondary}>느낌이 아니라 몇 주 동안의 기록으로 판단할 수 있게 도와드려요.</Text>
            {STEPS.map(([title, body], i) => (
              <Card key={title} tone="subtle">
                <Text variant="caption" color={color.text.secondary}>{`${i + 1}단계 · ${title}`}</Text>
                <Text color={color.text.primary}>{body}</Text>
              </Card>
            ))}
            <Button label="실험 시작하기" onPress={() => router.push('/experiments/new')} />
          </>
        )
      )}

      {past.length > 0 && (
        <>
          <View style={{ height: space.sm }} />
          <Text variant="headline">지난 실험</Text>
          <View>
            {past.map((e, i) => (
              <View key={e.id}>
                {i > 0 && <Divider />}
                <Pressable accessibilityRole="button" onPress={() => router.push(`/experiments/${e.id}`)}
                  style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm, gap: space.sm }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyStrong">{e.title}</Text>
                    <Text variant="caption" color={color.text.secondary}>
                      {`${formatShortDate(parseLocalDate(e.start_at))} ~ ${formatShortDate(parseLocalDate(e.end_at))}`}
                    </Text>
                  </View>
                  <Icon name="chevron-right" size={18} color={color.text.tertiary} />
                </Pressable>
              </View>
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}
