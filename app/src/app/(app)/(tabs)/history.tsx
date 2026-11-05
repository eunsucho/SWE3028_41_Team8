import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, Card, Divider, Screen, Text } from '@/components/ui';
import { insightSentence, tagInsights } from '@/domain/insights';
import { backend, type Observation } from '@/data';
import { formatDate, washedLabel } from '@/domain/format';
import { recordHeadline } from '@/domain/report';
import { color, space } from '@/theme/tokens';

function statusLine(o: Observation, list: Observation[]): string {
  if (o.status === 'done') return recordHeadline(o, list.find((p) => p.id === o.prev_observation_id)?.result);
  if (o.status === 'error') return o.error_code === 'server_error' ? '분석하지 못했어요' : '사진을 다시 찍어야 해요';
  return '분석 중이에요';
}

/** 태그와 결과가 같이 움직인 경향. 기록이 쌓여야 보인다. */
function Insights({ list }: { list: Observation[] }) {
  const insights = tagInsights(list).slice(0, 3);
  const tagged = list.filter((o) => o.status === 'done' && o.tags.length > 0).length;
  if (!insights.length) {
    if (list.length < 4) return null;
    return (
      <Card tone="subtle">
        <Text variant="caption" color={color.text.secondary}>
          {tagged === 0
            ? '촬영할 때 음주·수면 부족 같은 태그를 남기면, 어떤 날 두피가 달랐는지 찾아드려요.'
            : '아직 태그와 함께 달라진 항목이 없어요. 기록이 쌓이면 여기에 보여드려요.'}
        </Text>
      </Card>
    );
  }
  return (
    <Card tone="accent">
      <Text variant="caption" color={color.text.accent}>내 기록에서 보인 경향</Text>
      {insights.map((i) => (
        <View key={i.tag} style={{ gap: 2 }}>
          <Text variant="bodyStrong">{insightSentence(i)}</Text>
          <Text variant="caption" color={color.text.secondary}>{`표시한 날 ${i.withCount}번 · 아닌 날 ${i.withoutCount}번의 평균 비교`}</Text>
        </View>
      ))}
      <Text variant="caption" color={color.text.tertiary}>같이 나타난 경향일 뿐, 원인이라는 뜻은 아니에요.</Text>
    </Card>
  );
}

export default function History() {
  const [list, setList] = useState<Observation[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      backend.listObservations(100).then(setList);
    }, []),
  );

  return (
    <Screen>
      <View style={{ height: space.xl }} />
      <Text variant="title1">기록</Text>
      {list && <Insights list={list} />}
      {list && list.length === 0 && (
        <>
          <Text color={color.text.secondary}>아직 기록이 없어요. 첫 사진을 찍으면 여기에 쌓여요.</Text>
          <Button label="두피 촬영하기" icon="camera" onPress={() => router.push('/capture/guide')} />
        </>
      )}
      {list?.map((o, i) => (
        <View key={o.id}>
          {i > 0 && <Divider />}
          <Pressable accessibilityRole="button" style={{ paddingVertical: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.sm }}
            onPress={() => router.push(o.status === 'done' ? `/report/${o.id}` : `/analyzing/${o.id}`)}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="caption" color={color.text.secondary}>
                {`${formatDate(o.created_at)} · ${washedLabel(o.washed_hours_ago)}${o.tags.length ? ` · ${o.tags.join(', ')}` : ''}`}
              </Text>
              <Text variant="bodyStrong" color={o.status === 'error' ? color.text.danger : color.text.primary}>{statusLine(o, list)}</Text>
            </View>
            <Icon name="chevron-right" size={18} color={color.text.tertiary} />
          </Pressable>
        </View>
      ))}
    </Screen>
  );
}
