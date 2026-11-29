import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Illustration, ILLUS_OF } from '@/components/Art';
import { Icon } from '@/components/Icon';
import { Button, Pill, Text } from '@/components/ui';
import type { Experiment } from '@/data';
import { experimentProgress, formatShortDate, parseLocalDate } from '@/domain/experiment';
import { color, palette, radius, space } from '@/theme/tokens';

/**
 * 홈의 쓰는 제품 카드 (Figma 16번 X1 v5). 11/29부터 '실험'이 아니라 쓰는 제품 표시.
 * 쓰는 중이면 이름·며칠째·그림, 누르면 그 기간 화면. 없으면 바꾼 것 알려주기 안내.
 */
export function ChangeCard({ running }: { running: Experiment | null }) {
  if (!running) {
    return (
      <View style={[s.card, s.empty]}>
        <Text variant="caption" color={palette.violet} style={{ fontWeight: '700' }}>쓰는 제품</Text>
        <Text variant="headline">샴푸나 습관을 바꿨나요?</Text>
        <Text variant="body">바꾸기 전과 비교해서 달라졌는지 알려드릴게요.</Text>
        <Button label="바꾼 것 알려주기" onPress={() => router.push('/experiments/new')} style={{ marginTop: space.xs }} />
      </View>
    );
  }
  const p = experimentProgress(running);
  return (
    <Pressable onPress={() => router.push(`/experiments/${running.id}`)} accessibilityRole="button" accessibilityLabel="쓰는 제품 기록 보기" style={s.card}>
      <View style={{ flex: 1, gap: 4 }}>
        <Pill label="● 쓰는 중" bg={palette.lavender} fg={palette.violet} />
        <Text variant="title1" style={{ fontSize: 24, lineHeight: 30 }} numberOfLines={2}>{running.product_name || running.title}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <Text variant="headline" color={palette.violet}>{`${p.day}일째`}</Text>
          <Text variant="caption" color={color.text.secondary}>{`${formatShortDate(parseLocalDate(running.start_at))}부터`}</Text>
        </View>
        <View style={s.hint}>
          <Icon name="flip" size={13} color={palette.violet} />
          <Text variant="micro" color={palette.violet}>달라진 점 보기</Text>
        </View>
      </View>
      <Illustration name={ILLUS_OF[running.change_type]} size={112} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.xl, borderWidth: 2.5,
    borderColor: palette.violetSoft, backgroundColor: '#FFFFFF', padding: space.md,
  },
  empty: { flexDirection: 'column', alignItems: 'stretch', borderStyle: 'dashed', borderWidth: 1.5, gap: 4 },
  hint: {
    flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: space.xs,
    backgroundColor: palette.lavender, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.full,
  },
});
