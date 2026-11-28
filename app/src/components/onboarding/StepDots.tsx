import { StyleSheet, View } from 'react-native';

import { palette, radius } from '@/theme/tokens';

/**
 * 첫 체험 진행 막대 (Figma 16번 첫 체험 v3): 1 유형 · 2 고민 · 3 지금 샴푸 · 4 궁합.
 * 지금 단계까지 칠한다. onColor: 보라 배경 위(흰색), tint: 칠할 색을 따로 (궁합 화면의 분홍 등)
 */
export function StepDots({ step, total = 4, onColor = false, tint }: { step: number; total?: number; onColor?: boolean; tint?: string }) {
  const on = tint ?? (onColor ? '#FFFFFF' : palette.violet);
  const off = onColor ? 'rgba(255,255,255,0.3)' : palette.lavenderStrong;
  return (
    <View style={s.row} accessibilityLabel={`첫 체험 ${total}단계 중 ${step}단계`}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[s.bar, { backgroundColor: i < step ? on : off }]} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 2, alignItems: 'center', marginLeft: 38, marginRight: 2 },
  bar: { flex: 1, height: 4, borderRadius: radius.full },
});
