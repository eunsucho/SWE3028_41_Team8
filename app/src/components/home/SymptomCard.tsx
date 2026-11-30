import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { degreeLevel } from '@/domain/scalpDegree';
import { CHANGE_BADGE, DISPLAY_SYMPTOMS, topSymptom, VERDICT, type DisplayKey, type DisplayScores } from '@/domain/symptoms';
import { color, palette, radius, space } from '@/theme/tokens';

const TRACK = 96;
const BAR_W = 26;

/** '#RRGGBB' → rgba (막대 길·강조 칸의 옅은 색) */
function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/**
 * 홈 '오늘 두피' (Figma 16번 X1 v5): 증상 다섯 가지 + 탈모 막대.
 * 높이 = 단계(양호·주의·관리 필요·집중 관리). 가장 눈에 띄는 증상 칸만 옅게 칠한다.
 * 글자는 이름과 지난번 대비 변화(개선 보라, 악화 분홍)뿐. 점수는 쓰지 않고, 변화가 흔들림 기준 안쪽이면 아무것도 안 쓴다.
 */
export function SymptomCard({ deg, changes, onPress }:
  { deg: DisplayScores; changes: Partial<Record<DisplayKey, 'improved' | 'worsened'>>; onPress?: () => void }) {
  const top = topSymptom(deg);
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" accessibilityLabel="오늘 결과 자세히 보기" style={s.card}>
      <Text variant="headline">오늘 두피</Text>
      <View style={s.row}>
        {DISPLAY_SYMPTOMS.map((sy) => {
          const d = deg[sy.key];
          const lv = d == null ? 0 : degreeLevel(d);
          const h = lv === 0 ? BAR_W : Math.round((TRACK * (lv + 1)) / 4);
          const change = changes[sy.key];
          return (
            <View key={sy.key} style={[s.col, top?.key === sy.key && { backgroundColor: alpha(sy.color, 0.14) }]}
              accessibilityLabel={`${sy.label} ${VERDICT[lv]}${change ? `, 지난번보다 ${change === 'improved' ? '개선' : '악화'}` : ''}`}>
              <View style={[s.track, { backgroundColor: alpha(sy.color, 0.18) }]}>
                <View style={[s.fill, { height: h, backgroundColor: sy.color }]} />
              </View>
              <Text variant="label" style={{ fontWeight: '700' }}>{sy.label}</Text>
              {change ? (
                <View style={[s.badge, { backgroundColor: change === 'improved' ? palette.violet : palette.rose }]}>
                  <Text variant="micro" color="#FFFFFF" style={{ fontWeight: '700' }}>{CHANGE_BADGE[change]}</Text>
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
