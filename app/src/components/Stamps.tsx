import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Character } from '@/components/Art';
import { Text } from '@/components/ui';
import type { Observation } from '@/data/types';
import { toLocalDateString } from '@/domain/experiment';
import { calendarCells, stampsByDay, WEEK_MON } from '@/domain/stamps';
import { color, palette, radius, space } from '@/theme/tokens';

const openReport = (o: Observation) => router.push(`/report/${o.id}`);

/**
 * 기록 탭: 한 달 도장 달력. 찍은 날은 그날 결과 캐릭터, 바꾼 기간(periods)은 칸 바탕을 연하게 칠한다.
 */
export function MonthStamps({ month, observations, periods, bare = false }:
  { month: Date; observations: Observation[]; periods: { start: string; end: string; tint: string }[]; bare?: boolean }) {
  const stamps = stampsByDay(observations);
  const today = toLocalDateString(new Date());
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const cells = calendarCells(toLocalDateString(first), toLocalDateString(last));
  const tintOf = (ymd: string) => periods.find((p) => p.start <= ymd && ymd <= p.end)?.tint;
  return (
    <View style={bare ? st.calBare : st.cal}>
      <View style={st.calRow}>
        {WEEK_MON.map((w) => <Text key={w} variant="micro" color={color.text.tertiary} style={st.calHead}>{w}</Text>)}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={st.calRow}>
          {cells.slice(r * 7, r * 7 + 7).map((c, i) => {
            if (!c) return <View key={i} style={[st.cell, bare && st.cellBare]} />;
            const o = stamps.get(c.ymd);
            const tint = tintOf(c.ymd);
            return (
              <Pressable key={c.ymd} disabled={!o} onPress={() => o && openReport(o)} style={[st.cell, bare && st.cellBare, tint && { backgroundColor: tint }]}
                accessibilityLabel={`${c.date.getMonth() + 1}월 ${c.date.getDate()}일${o ? ', 촬영일' : ''}`}>
                {o ? <Character type={o.result?.scalp_type} size={bare ? 36 : 34} /> : (
                  <View style={[st.dot, c.ymd === today && st.todayDot]}>
                    <Text variant="micro" color={c.ymd <= today ? color.text.secondary : color.text.tertiary}>{c.date.getDate()}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  cal: { backgroundColor: color.bg.subtle, borderRadius: radius.lg, padding: space.sm, gap: 4 },
  calBare: { gap: 0 },
  cellBare: { height: 42 },
  calRow: { flexDirection: 'row' },
  calHead: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  todayDot: { borderWidth: 2, borderColor: palette.ink, backgroundColor: '#FFFFFF' },
});
