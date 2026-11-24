import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { openCapture } from '@/capture/openCapture';
import { Icon } from '@/components/Icon';
import { ScalpThumb } from '@/components/ScalpImage';
import { Button, Card, Divider, NavBar, Screen, Text } from '@/components/ui';
import { insightSentence, tagInsights } from '@/domain/insights';
import { backend, type Observation } from '@/data';
import { formatDate, washedLabel } from '@/domain/format';
import { typeDegrees } from '@/domain/scalpDegree';
import { symptomDegrees, symptomHeadline, todayHeadline } from '@/domain/symptoms';
import { color, space } from '@/theme/tokens';

function statusLine(o: Observation, list: Observation[]): string {
  if (o.status === 'done') {
    const prev = list.find((p) => p.id === o.prev_observation_id)?.result;
    return prev ? symptomHeadline(typeDegrees(prev.items), typeDegrees(o.result?.items), undefined, '지난번') : todayHeadline(symptomDegrees(o.result)).title.replace('\n', ' ');
  }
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
    <Screen header={<NavBar leading="back" onLeading={() => (router.canGoBack() ? router.back() : router.navigate('/'))} />}>
      <Text variant="title1">전체 촬영</Text>
      {list && <Text variant="caption" color={color.text.secondary} style={{ marginTop: -space.sm }}>{`지금까지 ${list.length}번 찍었어요`}</Text>}
      {list && <Insights list={list} />}
      {list && list.length === 0 && (
        <>
          <Text color={color.text.secondary}>아직 기록이 없어요. 첫 사진을 찍으면 여기에 쌓여요.</Text>
          <Button label="두피 찍기" icon="camera" onPress={openCapture} />
        </>
      )}
      {list?.map((o, i) => (
        <View key={o.id}>
          {i > 0 && <Divider />}
          <Pressable accessibilityRole="button" style={{ paddingVertical: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.sm }}
            onPress={() => router.push(o.status === 'done' ? `/report/${o.id}` : `/analyzing/${o.id}`)}>
            <ScalpThumb imagePath={o.image_path} size={52} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong" color={o.status === 'error' ? color.text.danger : color.text.primary}>{formatDate(o.created_at)}</Text>
              <Text variant="caption" color={color.text.secondary} numberOfLines={1}>{statusLine(o, list)}</Text>
              <Text variant="micro" color={color.text.tertiary}>{`${washedLabel(o.washed_hours_ago)}${o.tags.length ? ` · ${o.tags.join(', ')}` : ''}`}</Text>
            </View>
            <Icon name="chevron-right" size={18} color={color.text.tertiary} />
          </Pressable>
        </View>
      ))}
    </Screen>
  );
}
