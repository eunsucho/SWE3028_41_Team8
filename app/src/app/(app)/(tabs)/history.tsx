import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, Divider, Screen, Text } from '@/components/ui';
import { backend, type Observation } from '@/data';
import { formatDate, washedLabel } from '@/domain/format';
import { buildHeadline } from '@/domain/report';
import { color, space } from '@/theme/tokens';

function statusLine(o: Observation): string {
  if (o.status === 'done') return buildHeadline(o.changes ?? {}, Boolean(o.prev_observation_id));
  if (o.status === 'error') return o.error_code === 'server_error' ? '분석하지 못했어요' : '사진을 다시 찍어야 해요';
  return '분석 중이에요';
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
              <Text variant="bodyStrong" color={o.status === 'error' ? color.text.danger : color.text.primary}>{statusLine(o)}</Text>
            </View>
            <Icon name="chevron-right" size={18} color={color.text.tertiary} />
          </Pressable>
        </View>
      ))}
    </Screen>
  );
}
