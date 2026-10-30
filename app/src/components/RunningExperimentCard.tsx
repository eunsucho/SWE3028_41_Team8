import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { Experiment } from '@/data';
import { experimentProgress, formatSchedule, formatShortDate } from '@/domain/experiment';
import { color } from '@/theme/tokens';
import { Icon } from './Icon';
import { Card, Text } from './ui';

/** 진행 중인 실험 요약 카드 (홈·실험 탭) */
export function RunningExperimentCard({ exp }: { exp: Experiment }) {
  const p = experimentProgress(exp);
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(`/experiments/${exp.id}`)}>
      <Card tone="accent">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text variant="caption" color={color.text.accent}>{`진행 중 · ${p.day}일째 / ${p.totalDays}일`}</Text>
          <Icon name="chevron-right" size={18} color={color.text.tertiary} />
        </View>
        <Text variant="headline">{exp.title}</Text>
        <Text variant="caption" color={color.text.secondary}>
          {p.finished || (!p.isShootDay && !p.nextShootDate)
            ? '촬영이 모두 끝났어요. 결과를 확인해 보세요'
            : p.isShootDay
              ? `오늘은 찍는 날이에요 · 매주 ${formatSchedule(exp.schedule_days)}`
              : p.nextShootDate
                ? `다음 촬영 ${formatShortDate(p.nextShootDate)} · 매주 ${formatSchedule(exp.schedule_days)}`
                : `매주 ${formatSchedule(exp.schedule_days)}`}
        </Text>
      </Card>
    </Pressable>
  );
}
