import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Character } from '@/components/Art';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/ui';
import type { Observation } from '@/data/types';
import { toLocalDateString } from '@/domain/experiment';
import { calendarCells, stampsByDay, WEEK_MON, weekDays } from '@/domain/stamps';
import { color, palette, radius, space } from '@/theme/tokens';

const openReport = (o: Observation) => router.push(`/report/${o.id}`);

/**
 * 이번 주 월~일 알약 7칸. 찍은 날은 그날 결과 캐릭터, 오늘은 흰 알약, 다음 촬영일(nextShoot)은 카메라 표시.
 * onColor: 홈 보라 구간 위 (알약은 연보라 한 가지, Figma 16번 X1 v5)
 */
export function WeekStrip({ observations, nextShoot, onColor = false }:
  { observations: Observation[]; nextShoot?: string | null; onColor?: boolean }) {
  const stamps = stampsByDay(observations);
  const today = toLocalDateString(new Date());
  return (
    <View style={st.week}>
      {weekDays().map((d, i) => {
        const ymd = toLocalDateString(d);
        const o = stamps.get(ymd);
        const isToday = ymd === today;
        const isNext = !o && ymd === nextShoot;
        const label = onColor ? (isToday ? palette.violet : '#FFFFFF') : isToday ? palette.violet : color.text.secondary;
        const mark = onColor ? (isToday ? palette.violet : 'rgba(255,255,255,0.75)') : isToday ? palette.violetSoft : color.border.default;
        return (
          <Pressable key={ymd} disabled={!o} onPress={() => o && openReport(o)} accessibilityRole={o ? 'button' : undefined}
            accessibilityLabel={`${WEEK_MON[i]}요일${o ? ', 찍은 날' : isNext ? ', 다음 촬영일' : ''}`}
            style={[st.day, onColor && st.dayOnColor, isToday && (onColor ? st.todayOnColor : st.today)]}>
            <Text variant="micro" color={label} style={isToday ? { fontWeight: '700' } : undefined}>{isToday ? '오늘' : WEEK_MON[i]}</Text>
            <View style={st.stampBox}>
              {o ? <Character type={o.result?.scalp_type} size={onColor ? 26 : 30} />
                : isNext ? <View style={{ marginBottom: 4 }}><Icon name="camera" size={17} color={mark} /></View>
                  : <View style={[st.empty, { borderColor: mark }]} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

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
                accessibilityLabel={`${c.date.getMonth() + 1}월 ${c.date.getDate()}일${o ? ', 촬영일' : ''}`}>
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
  dayOnColor: { backgroundColor: '#9682F2', borderRadius: radius.full, paddingTop: 8, paddingBottom: 6 },
  todayOnColor: { backgroundColor: '#FFFFFF' },
  stampBox: { height: 30, justifyContent: 'flex-end', alignItems: 'center' },
  empty: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderStyle: 'dashed', borderColor: color.border.default, marginBottom: 6 },
  cal: { backgroundColor: color.bg.subtle, borderRadius: radius.lg, padding: space.sm, gap: 4 },
  calBare: { gap: 0 },
  cellBare: { height: 42 },
  calRow: { flexDirection: 'row' },
  calHead: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  todayDot: { borderWidth: 2, borderColor: palette.ink, backgroundColor: '#FFFFFF' },
});
