import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Character } from '@/components/Art';
import { Text } from '@/components/ui';
import type { Observation } from '@/data/types';
import { toLocalDateString } from '@/domain/experiment';
import { calendarCells, stampsByDay, WEEK_MON, weekDays } from '@/domain/stamps';
import { color, palette, radius, space } from '@/theme/tokens';

const openReport = (o: Observation) => router.push(`/report/${o.id}`);

/** 홈: 이번 주 월~일. 찍은 날은 그날 결과 캐릭터, 오늘은 보라 테두리 (검은 칸이면 검은 캐릭터가 묻힌다) */
export function WeekStrip({ observations }: { observations: Observation[] }) {
  const stamps = stampsByDay(observations);
  const today = toLocalDateString(new Date());
  return (
    <View style={st.week}>
      {weekDays().map((d, i) => {
        const ymd = toLocalDateString(d);
        const o = stamps.get(ymd);
        const isToday = ymd === today;
        return (
          <Pressable key={ymd} disabled={!o} onPress={() => o && openReport(o)} accessibilityRole={o ? 'button' : undefined}
            accessibilityLabel={`${WEEK_MON[i]}요일${o ? ', 찍은 날' : ''}`}
            style={[st.day, isToday && st.today]}>
            <Text variant="micro" color={isToday ? palette.violet : color.text.secondary} style={isToday ? { fontWeight: '700' } : undefined}>{isToday ? '오늘' : WEEK_MON[i]}</Text>
            <View style={st.stampBox}>
              {o ? <Character type={o.result?.scalp_type} size={30} /> : <View style={[st.empty, isToday && { borderColor: palette.violetSoft }]} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 해보기: 시작일~끝날 달력. 찍은 날은 그날 결과 캐릭터 도장 */
export function StampCalendar({ start, end, observations }: { start: string; end: string; observations: Observation[] }) {
  const stamps = stampsByDay(observations);
  const today = toLocalDateString(new Date());
  const cells = calendarCells(start, end);
  return (
    <View style={st.cal}>
      <View style={st.calRow}>
        {WEEK_MON.map((w) => <Text key={w} variant="micro" color={color.text.tertiary} style={st.calHead}>{w}</Text>)}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={st.calRow}>
          {cells.slice(r * 7, r * 7 + 7).map((c, i) => {
            if (!c) return <View key={i} style={st.cell} />;
            const o = stamps.get(c.ymd);
            const past = c.ymd <= today;
            return (
              <Pressable key={c.ymd} disabled={!o} onPress={() => o && openReport(o)} style={st.cell}
                accessibilityLabel={`${c.date.getMonth() + 1}월 ${c.date.getDate()}일${o ? ', 찍은 날' : ''}`}>
                {o ? <Character type={o.result?.scalp_type} size={34} /> : (
                  <View style={[st.dot, past && { backgroundColor: color.bg.muted }, c.ymd === today && st.todayDot]}>
                    <Text variant="micro" color={c.ymd === today ? palette.ink : color.text.tertiary}>{c.date.getDate()}</Text>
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
  week: { flexDirection: 'row', gap: 4 },
  day: { flex: 1, alignItems: 'center', gap: 2, paddingTop: 6, paddingBottom: 4, borderRadius: radius.md, backgroundColor: color.bg.subtle },
  today: { backgroundColor: palette.lavender, borderWidth: 1.5, borderColor: palette.violetSoft },
  stampBox: { height: 30, justifyContent: 'flex-end', alignItems: 'center' },
  empty: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderStyle: 'dashed', borderColor: color.border.default, marginBottom: 6 },
  cal: { backgroundColor: color.bg.subtle, borderRadius: radius.lg, padding: space.sm, gap: 4 },
  calRow: { flexDirection: 'row' },
  calHead: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  todayDot: { borderWidth: 2, borderColor: palette.ink, backgroundColor: '#FFFFFF' },
});
