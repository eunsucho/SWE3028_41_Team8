import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { openCapture } from '@/capture/openCapture';
import { Icon } from '@/components/Icon';
import { ScalpThumb } from '@/components/ScalpImage';
import { Button, Card, NavBar, Screen, Text } from '@/components/ui';
import { insightSentence, tagInsights } from '@/domain/insights';
import { backend, type Experiment, type Observation } from '@/data';
import { experimentProgress, isOpenEnded, toLocalDateString } from '@/domain/experiment';
import { formatDate, washedLabel } from '@/domain/format';
import { samePlaces } from '@/domain/spots';
import { typeDegrees } from '@/domain/scalpDegree';
import { symptomDegrees, symptomHeadline, todayHeadline } from '@/domain/symptoms';
import { color, palette, radius, space } from '@/theme/tokens';

function statusLine(o: Observation, list: Observation[]): string {
  if (o.status === 'done') {
    const prev = list.find((p) => p.id === o.prev_observation_id);
    const same = prev?.result ? samePlaces(prev, o) : null;
    return same ? symptomHeadline(typeDegrees(same.before?.items), typeDegrees(same.now?.items), undefined, '지난번') : todayHeadline(symptomDegrees(o.result)).title.replace('\n', ' ');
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

/**
 * 전체 촬영 기록 (마이 › 전체 촬영 기록 보기, 홈 월별 변화 › 전체). 11/29 기록 탭이 상세 탭으로 바뀌면서 탭에서 빠짐,
 * 한 달 달력은 홈으로 옮김 (Figma 19번). 바꾼 기간별로 묶은 기록 → 태그 경향
 */
export default function Records() {
  const [list, setList] = useState<Observation[] | null>(null);
  const [exps, setExps] = useState<Experiment[]>([]);

  useFocusEffect(
    useCallback(() => {
      backend.listObservations(100).then(setList).catch(() => setList([]));
      backend.listExperiments().then(setExps).catch(() => {});
    }, []),
  );

  // 끝을 정하지 않은 기간(쓰는 중)은 오늘까지만 칠한다
  const today = toLocalDateString(new Date());
  const endOf = (e: Experiment) => (isOpenEnded(e.end_at) ? today : e.end_at);
  const doneCount = (list ?? []).filter((o) => o.status === 'done').length;

  // 최근 순으로, 같은 제품을 쓴 기간의 기록은 한 덩어리로
  const sections: { exp: Experiment | null; items: Observation[] }[] = [];
  for (const o of list ?? []) {
    const exp = exps.find((e) => e.id === o.experiment_id) ?? null;
    const last = sections[sections.length - 1];
    if (last && exp && last.exp?.id === exp.id) last.items.push(o);
    else sections.push({ exp, items: [o] });
  }

  return (
    <Screen header={<NavBar title="전체 촬영 기록" onLeading={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}>
      {list && <Text variant="body">{`지금까지 ${list.length}번 찍었어요`}</Text>}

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
  band: { borderRadius: radius.lg, padding: space.sm, gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.xs, borderRadius: radius.md },
  rowOnTint: { backgroundColor: '#FFFFFF' },
  rowPlain: { backgroundColor: color.bg.subtle, marginBottom: space.xs },
});
