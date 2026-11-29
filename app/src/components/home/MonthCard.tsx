import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { MonthStamps } from '@/components/Stamps';
import { Text } from '@/components/ui';
import type { Experiment, Observation } from '@/data';
import { captureCounts } from '@/domain/detail';
import { isOpenEnded, toLocalDateString } from '@/domain/experiment';
import { color, palette, space } from '@/theme/tokens';

/** "샴푸로", "토닉으로" (받침 있고 ㄹ이 아니면 '으로') */
function ro(word: string): string {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  const jong = c >= 0 && c <= 11171 ? c % 28 : 0;
  return `${word}${jong !== 0 && jong !== 8 ? '으로' : '로'}`;
}
const tintOf = (e: Experiment) => (e.change_type === 'habit' ? palette.yellowSubtle : palette.lavender);

/**
 * 홈 한 달 달력 카드 (Figma 19번 H1, 11/29 기록 탭에서 옮김).
 * 찍은 날 = 그날 결과 캐릭터(누르면 상세), 바꾼 기간 = 칸 바탕, 아래 범례와 이번 주·이번 달 횟수.
 */
export function MonthCard({ observations, experiments }: { observations: Observation[]; experiments: Experiment[] }) {
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const today = new Date();
  const todayYmd = toLocalDateString(today);
  const endOf = (e: Experiment) => (isOpenEnded(e.end_at) ? todayYmd : e.end_at);
  const periods = experiments.map((e) => ({ start: e.start_at, end: endOf(e), tint: tintOf(e) }));
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
  const inMonth = experiments.filter((e) => e.start_at.slice(0, 7) <= monthKey && monthKey <= endOf(e).slice(0, 7));
  const counts = captureCounts(observations, today);
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const isThisMonth = monthKey === todayYmd.slice(0, 7);

  return (
    <View style={s.card}>
      <View style={s.head}>
        <Text variant="bodyStrong" style={{ fontWeight: '700' }}>{`${month.getFullYear()}년 ${month.getMonth() + 1}월`}</Text>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Pressable onPress={() => shift(-1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="지난달"><Icon name="chevron-left" size={18} color={color.text.secondary} /></Pressable>
          <Pressable onPress={() => shift(1)} disabled={isThisMonth} hitSlop={10} accessibilityRole="button" accessibilityLabel="다음 달">
            <Icon name="chevron-right" size={18} color={isThisMonth ? color.border.default : color.text.secondary} />
          </Pressable>
        </View>
      </View>
      <MonthStamps month={month} observations={observations} periods={periods} bare />
      {inMonth.map((e) => (
        <View key={e.id} style={s.legend}>
          <View style={[s.swatch, { backgroundColor: tintOf(e) }]} />
          <Text variant="micro" color={color.text.secondary}>{`${e.change_type === 'habit' ? '연노랑' : '연보라'} 칸 = ${ro(e.product_name || e.title)} 바꾼 기간`}</Text>
        </View>
      ))}
      <View style={s.counts}>
        <Text variant="label" color={color.text.secondary}>이번 주</Text>
        <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }}>{`${counts.week}번`}</Text>
        <Text variant="label" color={color.text.secondary}>· 이번 달</Text>
        <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }}>{`${counts.month}번`}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: space.md, gap: 4 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6, marginBottom: 2 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 6, marginTop: 4 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  counts: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 6, marginTop: 4 },
});

