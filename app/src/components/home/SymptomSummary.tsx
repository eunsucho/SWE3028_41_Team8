import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { degreeLevel } from '@/domain/scalpDegree';
import { CHANGE_BADGE, DISPLAY_SYMPTOMS, HAIR_SYMPTOM, isNoticeable, lookAlikeNote, topSymptom, VERDICT, type DisplayKey, type DisplayScores, type DisplaySymptom } from '@/domain/symptoms';
import { color, palette, soft } from '@/theme/tokens';

type Changes = Partial<Record<DisplayKey, 'improved' | 'worsened'>>;

function Change({ v }: { v?: 'improved' | 'worsened' }) {
  if (!v) return null;
  return <Text variant="micro" color={v === 'improved' ? palette.violet : palette.rose} style={{ fontWeight: '700' }}>{CHANGE_BADGE[v]}</Text>;
}

/**
 * 증상 요약 (Figma 26번 12·16): 가장 눈에 띄는 증상 하나는 크게(네 칸 막대 + 단계), 나머지는 점 네 개로 작게.
 * 칸 수 = 단계(양호 1 · 주의 2 · 관리 필요 3 · 집중 관리 4). 모두 양호하면 큰 글자로 그렇게 쓰고 여섯 가지를 작게 보여 준다.
 * 지난번보다 달라진 증상에는 개선·악화를 붙인다 (흔들림 기준 안쪽이면 아무것도 안 쓴다).
 */
export function SymptomSummary({ deg, changes = {}, sub }: { deg: DisplayScores; changes?: Changes; sub?: string }) {
  // 탈모만 눈에 띄면 탈모를 크게 (다섯 가지가 양호해도 '모두 양호'는 아니다)
  const top: DisplaySymptom | null = topSymptom(deg) ?? (isNoticeable(deg.hair) ? HAIR_SYMPTOM : null);
  const lv = top ? degreeLevel(deg[top.key] ?? 0) : 0;
  const rest = DISPLAY_SYMPTOMS.filter((sy) => sy.key !== top?.key && deg[sy.key] != null);
  const note = lookAlikeNote(deg);
  return (
    <View style={{ gap: 14 }}>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={s.name}>{top ? top.label : '모두 양호해요'}</Text>
            {top && <Change v={changes[top.key]} />}
          </View>
          {sub && top && <Text variant="caption" color={soft.sub}>{sub}</Text>}
        </View>
        {top && <View style={[s.chip, { backgroundColor: `${top.color}3D` }]}><Text variant="label" color={top.text} style={{ fontWeight: '700' }}>{VERDICT[lv]}</Text></View>}
      </View>
      {top && (
        <View style={{ flexDirection: 'row', gap: 5 }} accessibilityLabel={`${top.label} ${VERDICT[lv]}`}>
          {[0, 1, 2, 3].map((i) => <View key={i} style={[s.bar, { backgroundColor: i <= lv ? top.color : '#E9E6F0' }]} />)}
        </View>
      )}
      <View style={s.row}>
        {rest.map((sy) => {
          const l = degreeLevel(deg[sy.key] ?? 0);
          return (
            <View key={sy.key} style={s.col} accessible accessibilityLabel={`${sy.label} ${VERDICT[l]}${changes[sy.key] ? `, 지난번보다 ${CHANGE_BADGE[changes[sy.key]!]}` : ''}`}>
              <View style={{ flexDirection: 'row', gap: 2.5 }}>{[0, 1, 2, 3].map((i) => <View key={i} style={[s.dot, { backgroundColor: i <= l ? sy.color : '#E3E0EA' }]} />)}</View>
              <Text variant="label" style={{ fontWeight: '700' }} numberOfLines={1}>{sy.label}</Text>
              <Text variant="micro" color={soft.sub} numberOfLines={1}>{VERDICT[l]}</Text>
              <Change v={changes[sy.key]} />
            </View>
          );
        })}
      </View>
      {note && <Text variant="micro" color={soft.sub} style={{ textAlign: 'center' }}>{note}</Text>}
    </View>
  );
}

/** 홈의 흰 카드. 누르면 상세 */
export function SymptomSummaryCard({ deg, changes, onPress }: { deg: DisplayScores; changes?: Changes; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" accessibilityLabel="오늘 결과 자세히 보기" style={s.card}>
      <SymptomSummary deg={deg} changes={changes} sub="가장 눈에 띄어요" />
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 30, paddingHorizontal: 22, paddingVertical: 22, boxShadow: soft.shadow },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontSize: 22, lineHeight: 30, fontWeight: '700', letterSpacing: -0.9, color: color.text.primary },
  chip: { borderRadius: 15, paddingHorizontal: 12, paddingVertical: 5 },
  bar: { flex: 1, height: 11, borderRadius: 6 },
  row: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: soft.hair, paddingTop: 14, marginHorizontal: -10 },
  col: { flex: 1, alignItems: 'center', gap: 3 },
  dot: { width: 5.5, height: 5.5, borderRadius: 3 },
});
