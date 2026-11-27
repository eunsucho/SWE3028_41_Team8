import { StyleSheet, View } from 'react-native';

import { palette, radius } from '@/theme/tokens';

/** 첫 체험 진행 점 (1 고민 · 2 첫 촬영 · 3 지금 샴푸 · 4 궁합). onColor: 보라 배경 위 */
export function StepDots({ step, total = 4, onColor = false }: { step: number; total?: number; onColor?: boolean }) {
  return (
    <View style={s.row} accessibilityLabel={`첫 체험 ${total}단계 중 ${step}단계`}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[s.dot, i + 1 === step && s.on,
          { backgroundColor: i + 1 === step ? (onColor ? '#FFFFFF' : palette.violet) : onColor ? 'rgba(255,255,255,0.35)' : palette.lavenderStrong }]} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: radius.full },
  on: { width: 20 },
});
