import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { openCapture } from '@/capture/openCapture';
import { Icon } from '@/components/Icon';
import { ScalpThumb } from '@/components/ScalpImage';
import { MonthStamps } from '@/components/Stamps';
import { Button, Card, Screen, Text } from '@/components/ui';
import { insightSentence, tagInsights } from '@/domain/insights';
import { backend, type Experiment, type Observation } from '@/data';
import { experimentProgress, isOpenEnded, toLocalDateString } from '@/domain/experiment';
import { formatDate, washedLabel } from '@/domain/format';
import { typeDegrees } from '@/domain/scalpDegree';
import { symptomDegrees, symptomHeadline, todayHeadline } from '@/domain/symptoms';
import { color, palette, radius, space } from '@/theme/tokens';

function statusLine(o: Observation, list: Observation[]): string {
  if (o.status === 'done') {
    const prev = list.find((p) => p.id === o.prev_observation_id)?.result;
    return prev ? symptomHeadline(typeDegrees(prev.items), typeDegrees(o.result?.items), undefined, '지난번') : todayHeadline(symptomDegrees(o.result)).title.replace('\n', ' ');
  }
  if (o.status === 'error') return o.error_code === 'server_error' ? '분석하지 못했어요' : '사진을 다시 찍어야 해요';
  return '분석 중이에요';
}

/** 태그와 결과가 같이 움직인 경향. 기록이 쌓여야 보인다. */
function Insights({ list }: { list: Observation[] }) {
  const insights = tagInsights(list).slice(0, 3);
  if (!insights.length) return null;
  return (
    <Card tone="accent">
      <Text variant="caption" color={color.text.accent}>내 기록에서 보인 경향</Text>
      {insights.map((i) => (
        <View key={i.tag} style={{ gap: 2 }}>
          <Text variant="bodyStrong">{insightSentence(i)}</Text>
          <Text variant="caption">{`표시한 날 ${i.withCount}번과 아닌 날 ${i.withoutCount}번을 비교했어요`}</Text>
        </View>
      ))}
    </Card>
  );
}

const md = (ymd: string) => { const [, m, d] = ymd.split('-').map(Number); return `${m}/${d}`; };
/** "샴푸로", "토닉으로", "물로" (받침 있고 ㄹ이 아니면 '으로') */
function ro(word: string): string {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  const jong = c >= 0 && c <= 11171 ? c % 28 : 0;
  return `${word}${jong !== 0 && jong !== 8 ? '으로' : '로'}`;
}
const tintOf = (e: Experiment) => (e.change_type === 'habit' ? palette.yellowSubtle : palette.lavender);
const inkOf = (e: Experiment) => (e.change_type === 'habit' ? palette.yellowText : palette.violet);

function Row({ o, list, onTint }: { o: Observation; list: Observation[]; onTint?: boolean }) {
  return (
    <Pressable accessibilityRole="button" style={[s.row, onTint ? s.rowOnTint : s.rowPlain]}
      onPress={() => router.push(o.status === 'done' ? `/report/${o.id}` : `/analyzing/${o.id}`)}>
      <ScalpThumb imagePath={o.image_path} size={44} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="bodyStrong" color={o.status === 'error' ? color.text.danger : color.text.primary}>{formatDate(o.created_at)}</Text>
        <Text variant="caption" numberOfLines={1}>{statusLine(o, list)}</Text>
        <Text variant="micro" color={color.text.tertiary} numberOfLines={1}>{`${washedLabel(o.washed_hours_ago)}${o.tags.length ? `, ${o.tags.join(', ')}` : ''}`}</Text>
      </View>
      <Icon name="chevron-right" size={18} color={color.text.tertiary} />
    </Pressable>
  );
}

/** 기록 탭 (2026-11-25): 한 달 도장 달력(바꾼 기간은 칸을 칠함) → 바꾼 기간별로 묶은 기록 → 태그 경향 */
export default function History() {
  const [list, setList] = useState<Observation[] | null>(null);
  const [exps, setExps] = useState<Experiment[]>([]);
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });

  useFocusEffect(
    useCallback(() => {
      backend.listObservations(100).then(setList).catch(() => setList([]));
      backend.listExperiments().then(setExps).catch(() => {});
    }, []),
  );

  // 끝을 정하지 않은 기간(쓰는 중)은 오늘까지만 칠한다
  const today = toLocalDateString(new Date());
  const endOf = (e: Experiment) => (isOpenEnded(e.end_at) ? today : e.end_at);
  const periods = exps.map((e) => ({ start: e.start_at, end: endOf(e), tint: tintOf(e) }));
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
  const inMonth = exps.filter((e) => e.start_at.slice(0, 7) <= monthKey && monthKey <= endOf(e).slice(0, 7));
  const doneCount = (list ?? []).filter((o) => o.status === 'done').length;
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  // 최근 순으로, 같은 제품을 쓴 기간의 기록은 한 덩어리로
  const sections: { exp: Experiment | null; items: Observation[] }[] = [];
  for (const o of list ?? []) {
    const exp = exps.find((e) => e.id === o.experiment_id) ?? null;
    const last = sections[sections.length - 1];
    if (last && exp && last.exp?.id === exp.id) last.items.push(o);
    else sections.push({ exp, items: [o] });
  }

  return (
    <Screen>
      <Text variant="title1" style={{ marginTop: space.md }}>기록</Text>
      {list && <Text variant="body" style={{ marginTop: -space.sm }}>{`지금까지 ${list.length}번 찍었어요`}</Text>}

      <View style={s.monthHead}>
        <Text variant="headline">{`${month.getFullYear()}년 ${month.getMonth() + 1}월`}</Text>
        <View style={{ flexDirection: 'row', gap: space.xs }}>
          <Pressable onPress={() => shift(-1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="지난달"><Icon name="chevron-left" size={20} color={color.text.secondary} /></Pressable>
          <Pressable onPress={() => shift(1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="다음 달"><Icon name="chevron-right" size={20} color={color.text.secondary} /></Pressable>
        </View>
      </View>
      <MonthStamps month={month} observations={list ?? []} periods={periods} />
      {inMonth.map((e) => (
        <View key={e.id} style={s.legend}>
          <View style={[s.swatch, { backgroundColor: tintOf(e) }]} />
          <Text variant="caption" color={color.text.secondary}>{`${ro(e.product_name || e.title)} 쓴 기간`}</Text>
        </View>
      ))}
      {doneCount >= 2 && (
        <Button variant="secondary" label="겹쳐서 비교하기" onPress={() => router.push('/compare')} />
      )}

      {list && list.length === 0 && (
        <>
          <Text>아직 기록이 없어요. 찍으면 여기에 쌓여요.</Text>
          <Button label="두피 찍기" icon="camera" onPress={openCapture} />
        </>
      )}

      {sections.map((sec, i) => sec.exp ? (
        <View key={`${sec.exp.id}-${i}`} style={[s.band, { backgroundColor: tintOf(sec.exp) }]}>
          <Pressable onPress={() => router.push(`/experiments/${sec.exp!.id}`)} accessibilityRole="button" style={{ gap: 2 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text variant="label" color={inkOf(sec.exp)} style={{ fontWeight: '700', flex: 1 }} numberOfLines={1}>{`${ro(sec.exp.product_name || sec.exp.title)} 쓴 기간`}</Text>
              <Text variant="caption" color={inkOf(sec.exp)}>{sec.exp.status === 'running' ? `${experimentProgress(sec.exp).day}일째 쓰는 중 ›` : '지난 기록 ›'}</Text>
            </View>
            <Text variant="label">{sec.exp.status === 'running' ? `${md(sec.exp.start_at)}부터 ${sec.items.length}번 찍었어요` : `${md(sec.exp.start_at)}~${md(endOf(sec.exp))} 동안 ${sec.items.length}번 찍었어요`}</Text>
          </Pressable>
          {sec.items.map((o) => <Row key={o.id} o={o} list={list ?? []} onTint />)}
        </View>
      ) : (
        <View key={`plain-${sec.items[0].id}`}>
          {sec.items.map((o) => <Row key={o.id} o={o} list={list ?? []} />)}
        </View>
      ))}

      {list && <Insights list={list} />}
    </Screen>
  );
}

const s = StyleSheet.create({
  monthHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.xs },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -space.xs },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  band: { borderRadius: radius.lg, padding: space.sm, gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.xs, borderRadius: radius.md },
  rowOnTint: { backgroundColor: '#FFFFFF' },
  rowPlain: { backgroundColor: color.bg.subtle, marginBottom: space.xs },
});
