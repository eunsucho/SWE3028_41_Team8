import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Illustration, ILLUS_OF } from '@/components/Art';
import { LineChart } from '@/components/LineChart';
import { ScalpImage, ScalpThumb } from '@/components/ScalpImage';
import { Button, Card, Divider, NavBar, Notice, Pill, Screen, SectionGap, Text } from '@/components/ui';
import { findProduct, ingredient, recommendFor, useCatalogVersion } from '@/data/catalog';
import { changeWord, deltaLabel, score100, SYMPTOM, SYMPTOMS, symptomDegrees, symptomHeadline, verdictOf, type SymptomKey } from '@/domain/symptoms';
import { backend, type ExperimentDetail, type Observation } from '@/data';
import {
  BASELINE_TARGET,
  CHANGE_TYPE_LABEL,
  countShootDays,
  experimentProgress,
  experimentShareText,
  formatSchedule,
  formatShortDate,
  MIN_COMPARABLE,
  parseLocalDate,
  summarizeExperiment,
  toLocalDateString,
} from '@/domain/experiment';
import { formatDate, washedLabel } from '@/domain/format';
import { syncReminders } from '@/notifications/reminders';
import { color, palette, radius, space } from '@/theme/tokens';

export default function ExperimentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [detail, setDetail] = useState<ExperimentDetail | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [tab, setTab] = useState<'change' | 'photo'>('change');
  const [openInfo, setOpenInfo] = useState(false);
  useCatalogVersion();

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
        <Text color={color.text.secondary}>{loaded ? '해보기를 찾을 수 없어요.' : '불러오는 중…'}</Text>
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
    ? '끝난 해보기예요'
    : wrapUp
      ? '촬영이 모두 끝났어요. 결과를 확정해 주세요'
      : shotToday
        ? '오늘 기록 완료'
        : progress.isShootDay
          ? '오늘은 찍는 날이에요'
          : progress.nextShootDate
            ? `다음 촬영: ${formatDate(progress.nextShootDate.toISOString())}`
            : '남은 촬영 요일이 없어요';

  const product = findProduct(exp.product_name);
  const lastDone = [...observations].reverse().find((o) => o.status === 'done' && o.result);
  const focus = recommendFor(lastDone?.result?.scalp_type).focus;
  const baseObs = observations.filter((o) => isBaseline.has(o.id) && o.status === 'done' && o.result);
  // 그래프 점: 시작(기준 평균) → 같은 조건 기록들
  const points = [
    { label: '시작', deg: (k: SymptomKey) => summary.baseline[SYMPTOM[k].type] ?? null },
    ...summary.comparable.map((o) => ({ label: shortDate(o.created_at), deg: (k: SymptomKey) => symptomDegrees(o.result)[k] ?? null })),
  ];
  const others = SYMPTOMS.filter((sy) => !focus.includes(sy.key));
  // Figma E1/E2: 기간이 끝나면 결과에 따라 다음 걸음을 보여준다
  const tones = focus.map((k) => {
    const b = summary.baseline[SYMPTOM[k].type];
    const c = summary.current[SYMPTOM[k].type];
    return b != null && c != null ? changeWord(b, c, summary.threshold).tone : 'same';
  });
  const improved = tones.includes('better') && !tones.includes('worse');
  const showWrap = (wrapUp || !running) && summary.status === 'ok';
  const next = exp.change_type === 'habit'
    ? { title: '샴푸를 바꿔 볼까요?', body: '습관만으로는 큰 변화가 없었어요. 다음 단계는 두피 유형에 맞는 샴푸예요.', label: '샴푸 해보기', go: () => router.push('/experiments/new?type=shampoo') }
    : { title: '약국에서 물어볼까요?', body: '바꿔 본 것만으로는 큰 변화가 없었어요. 약사에게 기록을 보여주면 더 정확히 골라줄 수 있어요.', label: '약국에서 할 수 있는 것', go: () => router.push('/step/pharmacy') };

  return (
    <Screen
      footer={running ? (
        <>
          {!wrapUp && (
            <Button label={needMoreBaseline ? '기준 사진 찍기' : '오늘 기록하기'} icon="camera" onPress={() => capture(needMoreBaseline)} />
          )}
          <Button variant={wrapUp ? 'primary' : 'ghost'} onPress={end}
            label={confirmEnd ? '한 번 더 누르면 해보기가 끝나요' : wrapUp ? '결과 확정하기' : '그만두기'} />
        </>
      ) : (
        <Button variant="secondary" label="새로 해보기" onPress={() => router.replace('/experiments/new')} />
      )}>
      {/* 위쪽: 바꾼 것 + 며칠째 (연보라) */}
      <View style={st.hero}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/experiment'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="뒤로">
          <Icon name="chevron-left" />
        </Pressable>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ flex: 1, gap: 2, paddingTop: space.md }}>
            <Text variant="caption" color={color.text.secondary}>{CHANGE_TYPE_LABEL[exp.change_type]}</Text>
            <Text variant="title1" style={{ fontSize: 23, lineHeight: 30 }} numberOfLines={3}>{exp.product_name || exp.title}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 4 }}>
              <Text variant="display" color={palette.violet}>{String(progress.day)}</Text>
              <Text variant="headline" color={palette.violet}>일째</Text>
            </View>
            <Text variant="caption" color={color.text.secondary}>
              {running ? `${formatShortDate(parseLocalDate(exp.end_at))}까지 해봐요 · 매주 ${formatSchedule(exp.schedule_days)}` : `${progress.totalDays}일 해봤어요`}
            </Text>
          </View>
          <Illustration name={ILLUS_OF[exp.change_type]} size={150} />
        </View>
        {product && product.look.length > 0 && (
          <>
            <View style={st.divider} />
            <Text variant="caption" color={palette.violet} style={{ fontWeight: '600' }}>{`들어 있는 성분 ${product.look.length}`}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
                {product.look.map((k, i) => (
                  <Pressable key={k} onPress={() => router.push(`/ingredient/${k}`)} style={[st.ing, i < product.look.length - 1 && st.ingDivider]} accessibilityRole="button">
                    {ingredient(k)?.icon ? <Image source={ingredient(k)!.icon!} style={{ width: 34, height: 34 }} /> : null}
                    <View>
                      <Text variant="bodyStrong">{ingredient(k)?.name ?? k}</Text>
                      <Text variant="caption" color={color.text.secondary}>{ingredient(k)?.short ?? ''}</Text>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
              <Pressable onPress={() => setOpenInfo(!openInfo)} style={st.toggle} accessibilityRole="button" accessibilityLabel={openInfo ? '샴푸 정보 접기' : '샴푸 정보 펼치기'}>
                <Icon name={openInfo ? 'chevron-up' : 'chevron-down'} size={18} color={palette.violet} />
              </Pressable>
            </View>
            {openInfo && (
              <View style={{ gap: 6, marginTop: space.xs }}>
                <View style={st.divider} />
                <Text variant="caption" color={palette.violet} style={{ fontWeight: '600' }}>자극 성분</Text>
                <Text variant="label">{product.caution.includes('sls') ? '!  강한 세정 성분이 들어 있어요' : '✓  강한 세정 성분 없어요'}</Text>
                <Text variant="label">{product.caution.includes('mit') ? '!  보존제 알레르기 성분이 들어 있어요' : '✓  보존제 알레르기 성분 없어요'}</Text>
                {product.caution.includes('fragrance') && <Text variant="label" color={palette.rose}>!  향료가 들어 있어요</Text>}
                <Text variant="caption" color={palette.violet} style={{ fontWeight: '600', marginTop: space.xs }}>{`전성분 ${product.ingredients.length}개`}</Text>
                <Text variant="caption" color={color.text.secondary}>{product.ingredients.join(', ')}</Text>
              </View>
            )}
          </>
        )}
      </View>

      {/* 탭: 변화 · 사진 */}
      <View style={st.tabs}>
        {(['change', 'photo'] as const).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} style={[st.tab, tab === t && st.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === t }}>
            <Text variant="bodyStrong" color={tab === t ? color.text.primary : color.text.tertiary}>{t === 'change' ? '변화' : '사진'}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'change' && (
        <>
          {showWrap && (improved ? (
            <View style={st.wrap}>
              <Text variant="caption" color={palette.violet} style={{ fontWeight: '700' }}>{`${progress.totalDays}일 해본 결과`}</Text>
              <Text variant="title2">{`${exp.product_name || exp.title}, 잘 맞았어요`}</Text>
              <Text variant="caption" color={color.text.secondary}>{`${focus.map((k) => SYMPTOM[k].label).join('·')} 기준으로 처음보다 나아졌어요. 계속 쓰면서 가끔 찍어 확인해 보세요.`}</Text>
              <View style={{ flexDirection: 'row', gap: space.xs, marginTop: space.xs }}>
                <Button label="계속 쓸게요" style={{ flex: 1 }} onPress={() => (running ? end() : router.navigate('/'))} />
                <Button variant="secondary" label="다른 걸 해볼래요" style={{ flex: 1 }} onPress={() => router.push('/experiments/new')} />
              </View>
            </View>
          ) : (
            <View style={[st.wrap, { backgroundColor: color.bg.subtle }]}>
              <Text variant="caption" color={color.text.secondary} style={{ fontWeight: '700' }}>{`${progress.totalDays}일 해본 결과`}</Text>
              <Text variant="title2">{next.title}</Text>
              <Text variant="caption" color={color.text.secondary}>{next.body}</Text>
              <Button label={next.label} style={{ marginTop: space.xs }} onPress={next.go} />
            </View>
          ))}
          {needMoreBaseline && (
            <Card tone="accent">
              <Text variant="caption" color={color.text.accent}>{`기준 사진 ${summary.baselineDone + baselinePending} / ${BASELINE_TARGET}`}</Text>
              <Text variant="headline">오늘 같은 자리를 두 번 찍어 주세요</Text>
              <Text variant="caption" color={color.text.secondary}>두 장의 차이만큼은 촬영 흔들림으로 보고, 그보다 큰 변화만 알려드려요.</Text>
            </Card>
          )}
          {summary.status === 'no_records' && (
            <Card tone="subtle">
              <Text variant="headline">아직 비교할 기록이 없어요</Text>
              <Text variant="caption" color={color.text.secondary}>{`기준 사진과 같은 조건(${washedLabel(summary.baselineWashed)} 무렵)에서 찍은 기록부터 비교돼요.`}</Text>
            </Card>
          )}
          {showResult && (
            <>
              <Text variant="title2">{symptomHeadline(summary.baseline, summary.current, summary.threshold)}</Text>
              <Text variant="caption" color={color.text.secondary} style={{ marginTop: -space.sm }}>{`같은 자리를 ${summary.comparable.length + baseObs.length}번 찍어서 비교했어요`}</Text>
              <LineChart
                xLabels={points.map((p) => p.label)}
                nextSlot={running}
                series={focus.map((k) => {
                  const b = summary.baseline[SYMPTOM[k].type];
                  const c = summary.current[SYMPTOM[k].type];
                  const tag = b != null && c != null ? deltaLabel(b, c, summary.threshold) : null;
                  return {
                    label: SYMPTOM[k].label, color: SYMPTOM[k].color, textColor: SYMPTOM[k].text,
                    values: points.map((p) => { const v = p.deg(k); return v == null ? null : score100(v); }),
                    endTag: tag ?? '그대로', endTagTone: tag ? (tag.startsWith('−') ? 'better' : 'worse') : 'same',
                  };
                })}
              />
              {summary.status === 'too_few' && (
                <Notice>
                  <Text variant="caption" color={color.text.secondary}>{`같은 조건 기록이 ${summary.comparable.length}번이라 아직 판단이 일러요. ${MIN_COMPARABLE}번부터 믿을 만해요.`}</Text>
                </Notice>
              )}
              <SectionGap />
              <Text variant="headline">다른 항목</Text>
              {others.map((sy) => {
                const b = summary.baseline[sy.type];
                const c = summary.current[sy.type];
                if (b == null || c == null) return null;
                const ch = changeWord(b, c, summary.threshold);
                return (
                  <View key={sy.key} style={st.other}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: sy.color }} />
                    <Text variant="bodyStrong" style={{ width: 56 }}>{sy.label}</Text>
                    <Pill label={verdictOf(c)} />
                    <View style={{ flex: 1 }} />
                    <Text variant="label" color={ch.tone === 'same' ? color.text.tertiary : ch.tone === 'better' ? palette.violet : palette.rose} style={{ fontWeight: ch.tone === 'same' ? '500' : '700' }}>{ch.word}</Text>
                  </View>
                );
              })}
              <Text variant="micro" color={color.text.tertiary}>
                {`점수는 0~100, 낮을수록 좋아요. 시작 기준 사진과 최근 같은 조건 기록 2번의 평균을 비교하고, 흔들림(±${score100(summary.threshold)}점)보다 크게 바뀐 것만 표시해요.`}
              </Text>
              <Button variant="ghost" label="결과 공유하기" style={{ alignSelf: 'flex-start', height: 40, paddingHorizontal: 0 }}
                onPress={() => {
                  backend.track('experiment_share');
                  Share.share({ message: experimentShareText(exp.title, progress.totalDays, summary) }).catch(() => {});
                }} />
            </>
          )}
        </>
      )}

      {tab === 'photo' && (
        <>
          {firstBaseline && latest && (
            <>
              <Text variant="headline">처음과 지금</Text>
              <View style={{ flexDirection: 'row', gap: space.xs }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <ScalpImage imagePath={firstBaseline.image_path} />
                  <Text variant="caption" color={color.text.secondary}>{`처음 · ${formatDate(firstBaseline.created_at)}`}</Text>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <ScalpImage imagePath={latest.image_path} />
                  <Text variant="caption" color={color.text.secondary}>{`지금 · ${formatDate(latest.created_at)}`}</Text>
                </View>
              </View>
              <SectionGap />
            </>
          )}
          {observations.filter((o) => o.status === 'done').length >= 2 && (
            <Button variant="secondary" label="겹쳐서 비교하기" onPress={() => router.push({ pathname: '/compare', params: { experimentId: exp.id } })} />
          )}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text variant="headline">날짜별 사진</Text>
            <Text variant="caption" color={color.text.secondary}>{`${observations.length}장 · 찍은 날 ${countShootDays(records)}번`}</Text>
          </View>
          {[...observations].reverse().map((o, i) => (
            <View key={o.id}>
              {i > 0 && <Divider />}
              <RecordRow o={o} label={rowLabel(o, isBaseline.has(o.id), summary.comparable, summary.excluded)} />
            </View>
          ))}
          {running && progress.nextShootDate && (
            <Text variant="caption" color={color.text.tertiary}>{`다음 촬영 ${formatShortDate(progress.nextShootDate)} · ${statusLine}`}</Text>
          )}
        </>
      )}
    </Screen>
  );
}

function shortDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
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
      <ScalpThumb imagePath={o.image_path} size={52} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{formatDate(o.created_at)}</Text>
        <Text variant="caption" color={color.text.secondary}>{washedLabel(o.washed_hours_ago)}</Text>
      </View>
      <Text variant="label" color={label.tone}>{label.text}</Text>
      <Icon name="chevron-right" size={18} color={color.text.tertiary} />
    </Pressable>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: palette.lavender, marginHorizontal: -space.lg, paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.lg, gap: 6 },
  divider: { height: 1, backgroundColor: color.border.divider, marginVertical: space.xs },
  ing: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 14 },
  ingDivider: { borderRightWidth: 1, borderRightColor: color.border.divider, marginRight: 14 },
  toggle: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: color.border.default, marginTop: -space.md },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 2.5, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: color.text.primary },
  wrap: { backgroundColor: palette.lavender, borderRadius: radius.lg, padding: space.lg, gap: 6 },
  other: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xs, borderBottomWidth: 1, borderBottomColor: color.border.default },
});
