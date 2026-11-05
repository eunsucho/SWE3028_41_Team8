import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Share, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { ScalpImage } from '@/components/ScalpImage';
import { Button, Card, Divider, NavBar, Notice, Screen, Text } from '@/components/ui';
import { backend, type ExperimentDetail, type Observation } from '@/data';
import {
  BASELINE_TARGET,
  CHANGE_TYPE_LABEL,
  countShootDays,
  experimentHeadline,
  experimentProgress,
  experimentShareText,
  formatSchedule,
  formatShortDate,
  levelOf,
  MIN_COMPARABLE,
  parseLocalDate,
  summarizeExperiment,
  toLocalDateString,
} from '@/domain/experiment';
import { formatDate, washedLabel } from '@/domain/format';
import { CHANGE_LABEL, type Change } from '@/domain/items';
import { COMPARE_TYPES, DEGREE_LABEL, TYPE_NAME } from '@/domain/scalpDegree';
import { syncReminders } from '@/notifications/reminders';
import { color, radius, space } from '@/theme/tokens';

const CHANGE_COLOR: Record<Change, string> = {
  improved: color.status.improved,
  worsened: color.status.worsened,
  same: color.text.tertiary,
};

export default function ExperimentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [detail, setDetail] = useState<ExperimentDetail | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    backend.getExperimentDetail(id).then((d) => {
      setDetail(d);
      if (d) backend.track('experiment_view', { status: d.experiment.status, records: d.observations.length });
      setLoaded(true);
    });
  }, [id]);
  useFocusEffect(load);

  if (!detail) {
    return (
      <Screen header={<NavBar leading="back" onLeading={() => router.back()} />}>
        <Text color={color.text.secondary}>{loaded ? '실험을 찾을 수 없어요.' : '불러오는 중…'}</Text>
      </Screen>
    );
  }

  const { experiment: exp, observations, baselineIds } = detail;
  const running = exp.status === 'running';
  const progress = experimentProgress(exp);
  // 기간이 끝났거나, 남은 촬영 요일이 없으면 결과를 확정할 때
  const wrapUp = progress.finished || (!progress.isShootDay && !progress.nextShootDate);
  const summary = summarizeExperiment(observations, baselineIds);
  const isBaseline = new Set(baselineIds);
  const records = observations.filter((o) => !isBaseline.has(o.id));
  const shotToday = records.some((o) => toLocalDateString(new Date(o.created_at)) === toLocalDateString(new Date()));
  const baselinePending = observations.filter((o) => isBaseline.has(o.id) && (o.status === 'uploaded' || o.status === 'processing')).length;
  const needMoreBaseline = running && summary.baselineDone + baselinePending < BASELINE_TARGET;
  const firstBaseline = observations.find((o) => isBaseline.has(o.id) && o.status === 'done');
  const latest = summary.comparable[summary.comparable.length - 1];
  const showResult = summary.status === 'ok' || summary.status === 'too_few';

  const capture = (baseline: boolean) =>
    router.push({ pathname: '/capture/guide', params: baseline ? { experimentId: exp.id, baseline: '1' } : { experimentId: exp.id } });

  async function end() {
    if (!confirmEnd) return setConfirmEnd(true);
    await backend.setExperimentStatus(exp.id, 'finished');
    backend.track('experiment_end', { day: progress.day });
    await syncReminders().catch(() => {}); // 끝난 실험 알림 멈춤
    setConfirmEnd(false);
    load();
  }

  const statusLine = !running
    ? '끝난 실험이에요'
    : wrapUp
      ? '촬영이 모두 끝났어요. 결과를 확정해 주세요'
      : shotToday
        ? '오늘 기록 완료'
        : progress.isShootDay
          ? '오늘은 찍는 날이에요'
          : progress.nextShootDate
            ? `다음 촬영: ${formatDate(progress.nextShootDate.toISOString())}`
            : '남은 촬영 요일이 없어요';

  return (
    <Screen
      header={<NavBar title="실험" leading="back" onLeading={() => (router.canGoBack() ? router.back() : router.replace('/experiment'))} />}
      footer={running ? (
        <>
          {!wrapUp && (
            <Button label={needMoreBaseline ? '기준 사진 찍기' : '오늘 기록하기'} icon="camera" onPress={() => capture(needMoreBaseline)} />
          )}
          <Button variant={wrapUp ? 'primary' : 'ghost'} onPress={end}
            label={confirmEnd ? '한 번 더 누르면 실험이 끝나요' : wrapUp ? '결과 확정하기' : '실험 끝내기'} />
        </>
      ) : (
        <Button variant="secondary" label="새 실험 시작" onPress={() => router.replace('/experiments/new')} />
      )}>
      <Text variant="caption" color={color.text.secondary}>{CHANGE_TYPE_LABEL[exp.change_type]}</Text>
      <Text variant="title1">{exp.title}</Text>
      <Text variant="caption" color={color.text.secondary}>
        {`${formatShortDate(parseLocalDate(exp.start_at))} ~ ${formatShortDate(parseLocalDate(exp.end_at))} · 매주 ${formatSchedule(exp.schedule_days)}`}
      </Text>

      {/* 진행 */}
      <Card tone="subtle">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="headline">{`${progress.day}일째`}</Text>
          <Text variant="caption" color={color.text.secondary}>{`${progress.totalDays}일 중`}</Text>
        </View>
        <View style={{ height: 6, borderRadius: radius.full, backgroundColor: color.bg.muted, overflow: 'hidden' }}>
          <View style={{ width: `${Math.min(100, (progress.day / progress.totalDays) * 100)}%`, height: '100%', backgroundColor: color.bg.accent }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="caption" color={color.text.secondary}>{statusLine}</Text>
          <Text variant="caption" color={color.text.secondary}>
            {`찍은 날 ${countShootDays(records)}번${progress.plannedSessions > 0 ? ` · 예정 ${progress.plannedSessions}번` : ''}`}
          </Text>
        </View>
      </Card>

      {/* 기준 사진 */}
      {needMoreBaseline && (
        <Card tone="accent">
          <Text variant="caption" color={color.text.accent}>{`기준 사진 ${summary.baselineDone + baselinePending} / ${BASELINE_TARGET}`}</Text>
          <Text variant="headline">오늘 같은 자리를 두 번 찍어 주세요</Text>
          <Text variant="caption" color={color.text.secondary}>
            두 장의 차이만큼은 촬영 흔들림으로 보고, 그보다 큰 변화만 변화로 알려드려요.
          </Text>
        </Card>
      )}

      {/* 결과 */}
      {summary.status === 'no_records' && (
        <Card>
          <Text variant="headline">아직 비교할 기록이 없어요</Text>
          <Text variant="caption" color={color.text.secondary}>
            {`기준 사진과 같은 조건(${washedLabel(summary.baselineWashed)} 무렵)에서 찍은 기록부터 비교돼요.`}
          </Text>
        </Card>
      )}
      {showResult && (
        <>
          {!running && <Text variant="caption" color={color.text.accent}>{`${progress.totalDays}일 실험 결과`}</Text>}
          <Text variant="title2">{experimentHeadline(summary.changes)}</Text>
          {summary.status === 'too_few' && (
            <Notice>
              <Text variant="caption" color={color.text.secondary}>
                {`같은 조건 기록이 ${summary.comparable.length}번이라 아직 판단이 일러요. ${MIN_COMPARABLE}번부터 믿을 만해요.`}
              </Text>
            </Notice>
          )}
          {firstBaseline && latest && (
            <View style={{ flexDirection: 'row', gap: space.xs }}>
              <View style={{ flex: 1, gap: 4 }}>
                <ScalpImage imagePath={firstBaseline.image_path} />
                <Text variant="caption" color={color.text.secondary}>{`시작 · ${formatDate(firstBaseline.created_at)}`}</Text>
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <ScalpImage imagePath={latest.image_path} />
                <Text variant="caption" color={color.text.secondary}>{`최근 · ${formatDate(latest.created_at)}`}</Text>
              </View>
            </View>
          )}
          <View>
            {COMPARE_TYPES.filter((k) => summary.changes[k]).map((k, i) => {
              const ch = summary.changes[k]!;
              return (
                <View key={k}>
                  {i > 0 && <Divider />}
                  <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm, gap: space.sm }}>
                    <Text variant="bodyStrong" style={{ flex: 1 }}>{TYPE_NAME[k]}</Text>
                    <Text variant="caption" color={color.text.secondary}>
                      {`${DEGREE_LABEL[levelOf(summary.baseline[k]!)]} → ${DEGREE_LABEL[levelOf(summary.current[k]!)]}`}
                    </Text>
                    <Text variant="label" color={CHANGE_COLOR[ch]} style={{ width: 44, textAlign: 'right' }}>{CHANGE_LABEL[ch]}</Text>
                  </View>
                </View>
              );
            })}
          </View>
          <Text variant="caption" color={color.text.tertiary}>
            {`시작 기준 사진 평균과 최근 같은 조건 기록 2번의 평균을 비교했어요. 두피 타입별 정도가 흔들림 기준 ±${summary.threshold.toFixed(1)}단계보다 크게 바뀐 것만 표시해요.`}
          </Text>
          <Button variant="ghost" label="결과 공유하기" style={{ alignSelf: 'flex-start', height: 40, paddingHorizontal: 0 }}
            onPress={() => {
              backend.track('experiment_share');
              Share.share({ message: experimentShareText(exp.title, progress.totalDays, summary) }).catch(() => {});
            }} />
        </>
      )}

      {/* 근거: 기록 목록 */}
      {observations.length > 0 && (
        <>
          <View style={{ height: space.xs }} />
          <Text variant="headline">{`기록 ${observations.length}번`}</Text>
          <View>
            {[...observations].reverse().map((o, i) => (
              <View key={o.id}>
                {i > 0 && <Divider />}
                <RecordRow o={o} label={rowLabel(o, isBaseline.has(o.id), summary.comparable, summary.excluded)} />
              </View>
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}

function rowLabel(o: Observation, baseline: boolean, comparable: Observation[], excluded: Observation[]) {
  if (o.status === 'error') return { text: '실패', tone: color.text.danger };
  if (o.status !== 'done') return { text: '분석 중', tone: color.text.tertiary };
  if (baseline) return { text: '기준', tone: color.text.accent };
  if (comparable.includes(o)) return { text: '비교에 씀', tone: color.text.primary };
  if (excluded.includes(o)) return { text: '조건 달라 뺌', tone: color.text.tertiary };
  return { text: '', tone: color.text.tertiary };
}

function RecordRow({ o, label }: { o: Observation; label: { text: string; tone: string } }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(o.status === 'done' ? `/report/${o.id}` : `/analyzing/${o.id}`)}
      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm, gap: space.sm }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{formatDate(o.created_at)}</Text>
        <Text variant="caption" color={color.text.secondary}>{washedLabel(o.washed_hours_ago)}</Text>
      </View>
      <Text variant="label" color={label.tone}>{label.text}</Text>
      <Icon name="chevron-right" size={18} color={color.text.tertiary} />
    </Pressable>
  );
}
