import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Illustration, ILLUS_OF } from '@/components/Art';
import { Button, Pill, Text } from '@/components/ui';
import type { Experiment } from '@/data';
import { experimentProgress, formatShortDate, parseLocalDate } from '@/domain/experiment';
import { palette, space } from '@/theme/tokens';

/**
 * 홈의 쓰는 제품 카드 (Figma 16번 X1 v5). 11/29부터 '실험'이 아니라 쓰는 제품 표시.
 * 쓰는 중이면 이름·며칠째와 제품 그림, 누르면 그 기간 화면. 홈에서 오늘 두피 바로 아래 (11/29 피드백). 없으면 바꾼 것 알려주기 안내.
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
  // Figma 19번 H1: 얇은 보라 테두리, 이름 + 'n일째 · 달라진 점 보기 ›'
  return (
    <Pressable onPress={() => router.push(`/experiments/${running.id}`)} accessibilityRole="button" accessibilityLabel="쓰는 제품 기록 보기" style={s.card}>
      <View style={{ flex: 1, gap: 2 }}>
        <Pill label="● 쓰는 중" bg={palette.lavender} fg={palette.violet} />
        <Text style={s.name} numberOfLines={2}>{running.product_name || running.title}</Text>
        <Text variant="label" color={palette.violet} style={{ fontWeight: '600' }}>
          {`${p.day}일째 · ${formatShortDate(parseLocalDate(running.start_at))}부터 · 달라진 점 보기 ›`}
        </Text>
      </View>
      <Illustration name={ILLUS_OF[running.change_type]} size={96} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: 20, borderWidth: 1,
    borderColor: palette.violetSoft, backgroundColor: '#FFFFFF', padding: space.md,
  },
  name: { fontSize: 18, lineHeight: 25, fontWeight: '700', color: palette.ink, marginTop: 2 },
  empty: { flexDirection: 'column', alignItems: 'stretch', borderStyle: 'dashed', borderWidth: 1.5, gap: 4 },
});
