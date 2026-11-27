import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { degreeLevel } from '@/domain/scalpDegree';
import { SYMPTOMS, topSymptom, type SymptomKey, type SymptomScores } from '@/domain/symptoms';
import { color, palette, radius, space } from '@/theme/tokens';

const TRACK = 96;
const BAR_W = 26;

/** '#RRGGBB' → rgba (막대 길·강조 칸의 옅은 색) */
function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/**
 * 홈 '오늘 두피' (Figma 16번 X1 v5): 증상 다섯 가지 막대.
 * 높이 = 단계(괜찮아요·조금·꽤·많아요). 가장 눈에 띄는 증상 칸만 옅게 칠한다.
 * 글자는 이름과 지난번 대비 단계 변화(−1 좋아짐 보라, +1 나빠짐 분홍)뿐. 변화 없으면 아무것도 안 쓴다.
 */
export function SymptomCard({ deg, steps, onPress }:
  { deg: SymptomScores; steps: Partial<Record<SymptomKey, number>>; onPress?: () => void }) {
  const top = topSymptom(deg);
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" accessibilityLabel="오늘 결과 자세히 보기" style={s.card}>
      <Text variant="headline">오늘 두피</Text>
      <View style={s.row}>
        {SYMPTOMS.map((sy) => {
          const d = deg[sy.key];
          const lv = d == null ? 0 : degreeLevel(d);
          const h = lv === 0 ? BAR_W : Math.round((TRACK * (lv + 1)) / 4);
          const step = steps[sy.key];
          return (
            <View key={sy.key} style={[s.col, top?.key === sy.key && { backgroundColor: alpha(sy.color, 0.14) }]}
              accessibilityLabel={`${sy.label} ${['괜찮아요', '조금', '꽤', '많아요'][lv]}${step ? `, 지난번보다 ${step < 0 ? '줄었어요' : '늘었어요'}` : ''}`}>
              <View style={[s.track, { backgroundColor: alpha(sy.color, 0.18) }]}>
                <View style={[s.fill, { height: h, backgroundColor: sy.color }]} />
              </View>
              <Text variant="label" style={{ fontWeight: '700' }}>{sy.label}</Text>
              {step ? (
                <View style={[s.badge, { backgroundColor: step < 0 ? palette.violet : palette.rose }]}>
                  <Text variant="micro" color="#FFFFFF" style={{ fontWeight: '700' }}>{`${step < 0 ? '−' : '+'}${Math.abs(step)}`}</Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1, borderColor: color.border.default, padding: space.md, gap: space.sm },
  row: { flexDirection: 'row', gap: 4 },
  col: { flex: 1, alignItems: 'center', gap: space.xs, paddingVertical: 10, borderRadius: radius.lg },
  track: { width: BAR_W, height: TRACK, borderRadius: BAR_W / 2, overflow: 'hidden', justifyContent: 'flex-end' },
  fill: { width: BAR_W, borderRadius: BAR_W / 2 },
  badge: { borderRadius: radius.full, paddingHorizontal: 7, paddingVertical: 1 },
});
