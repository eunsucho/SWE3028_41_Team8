import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';

import { openCapture } from '@/capture/openCapture';
import { Icon } from '@/components/Icon';
import { Illustration, ILLUS_OF } from '@/components/Art';
import { LineChart } from '@/components/LineChart';
import { ScalpImage, ScalpThumb } from '@/components/ScalpImage';
import { Button, Card, Divider, NavBar, Notice, Pill, Screen, SectionGap, Text } from '@/components/ui';
import { findProduct, ingredient, recommendFor, useCatalogVersion } from '@/data/catalog';
import { changeWord, deltaLabel, scoreGap, SYMPTOM, SYMPTOMS, symptomDegrees, symptomHeadline, symptomScore, verdictOf, type SymptomKey } from '@/domain/symptoms';
import { backend, type ExperimentDetail, type Observation } from '@/data';
import {
  CHANGE_TYPE_LABEL,
  countShootDays,
  experimentProgress,
  experimentShareText,
  formatShortDate,
  MIN_COMPARABLE,
  parseLocalDate,
  summarizeExperiment,
  toLocalDateString,
} from '@/domain/experiment';
import { formatDate, washedLabel } from '@/domain/format';
import { color, palette, radius, space } from '@/theme/tokens';

export default function ExperimentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [detail, setDetail] = useState<ExperimentDetail | null>(null);
  const [loaded, setLoaded] = useState(false);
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
        <Text color={color.text.secondary}>{loaded ? '찾을 수 없어요.' : '불러오는 중…'}</Text>
      </Screen>
    );
  }

  const { experiment: exp, observations, baselineIds } = detail;
  const running = exp.status === 'running';
  const progress = experimentProgress(exp);
  const summary = summarizeExperiment(observations, baselineIds);
  const isBaseline = new Set(baselineIds);
  const records = observations.filter((o) => !isBaseline.has(o.id));
  // 기준 기록이 없으면 이 기간에 처음 찍는 기록이 기준이 된다 (ADR 0011)
  const noBaseline = summary.status === 'need_baseline';
  const firstBaseline = observations.find((o) => isBaseline.has(o.id) && o.status === 'done');
  const latest = summary.comparable[summary.comparable.length - 1];
  const showResult = summary.status === 'ok' || summary.status === 'too_few';

  // 그만 쓰면 오늘까지로 정리한다 (끝을 미리 정하지 않음, 11/29)
  async function end() {
    await backend.setExperimentStatus(exp.id, 'finished', toLocalDateString(new Date()));
    backend.track('experiment_end', { day: progress.day });
    load();
  }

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
  return (
    <Screen
      footer={running ? (
        <>
          <Button label="오늘 기록하기" icon="camera" onPress={openCapture} />
          <Button variant="ghost" onPress={end} label="이제 안 써요" />
        </>
      ) : (
        <Button variant="secondary" label="바꾼 것 새로 알려주기" onPress={() => router.replace('/experiments/new')} />
      )}>
      {/* 위쪽: 바꾼 것 + 며칠째 (연보라) */}
      <View style={st.hero}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="뒤로">
          <Icon name="chevron-left" />
        </Pressable>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ flex: 1, gap: 2, paddingTop: space.md }}>
            <Text variant="caption" color={color.text.secondary}>{CHANGE_TYPE_LABEL[exp.change_type]}</Text>
            <Text variant="title1" style={{ fontSize: 23, lineHeight: 30 }} numberOfLines={3}>{exp.product_name || exp.title}</Text>
            {running && (
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 4 }}>
                <Text variant="display" color={palette.violet}>{String(progress.day)}</Text>
                <Text variant="headline" color={palette.violet}>일째 쓰는 중</Text>
              </View>
            )}
            <Text variant="label">
              {running
                ? `${formatShortDate(parseLocalDate(exp.start_at))}부터 썼어요`
                : `${formatShortDate(parseLocalDate(exp.start_at))}부터 ${formatShortDate(parseLocalDate(exp.end_at))}까지 썼어요`}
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
          {noBaseline && (
            <Card tone="accent">
              <Text variant="headline">바꾸기 전 기록이 없어요</Text>
              <Text variant="body">오늘 찍는 기록부터 비교할게요.</Text>
            </Card>
          )}
          {summary.status === 'no_records' && (
            <Card tone="subtle">
              <Text variant="headline">아직 비교할 기록이 없어요</Text>
              <Text variant="body">{`한 번 더 찍으면 ${firstBaseline ? formatShortDate(new Date(firstBaseline.created_at)) : '처음'} 기록과 비교해 드릴게요.`}</Text>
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
                    values: points.map((p) => { const v = p.deg(k); return v == null ? null : symptomScore(v); }),
                    endTag: tag ?? '그대로', endTagTone: tag ? (tag.startsWith('−') ? 'better' : 'worse') : 'same',
                  };
                })}
              />
              {summary.status === 'too_few' && (
                <Notice>
                  <Text variant="label">{`아직 ${summary.comparable.length}번이라 판단하기 일러요. ${MIN_COMPARABLE}번 찍으면 믿을 만해져요.`}</Text>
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
                {`점수는 40~100점이고 높을수록 좋아요. ±${scoreGap(summary.threshold)}점보다 크게 바뀐 것만 알려드려요.`}
              </Text>
              <Button variant="ghost" label="결과 공유하기" style={{ alignSelf: 'flex-start', height: 40, paddingHorizontal: 0 }}
                onPress={() => {
                  backend.track('experiment_share');
                  Share.share({ message: experimentShareText(exp.title, progress.day, summary) }).catch(() => {});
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
                  <Text variant="caption" color={color.text.secondary}>{`처음 ${formatDate(firstBaseline.created_at)}`}</Text>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <ScalpImage imagePath={latest.image_path} />
                  <Text variant="caption" color={color.text.secondary}>{`지금 ${formatDate(latest.created_at)}`}</Text>
                </View>
              </View>
              <SectionGap />
            </>
          )}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text variant="headline">날짜별 사진</Text>
            <Text variant="label">{`${formatShortDate(parseLocalDate(exp.start_at))}부터 ${countShootDays(records)}번 찍었어요`}</Text>
          </View>
          {[...observations].reverse().map((o, i) => (
            <View key={o.id}>
              {i > 0 && <Divider />}
              <RecordRow o={o} label={rowLabel(o, isBaseline.has(o.id), summary.comparable)} />
            </View>
          ))}
        </>
      )}
    </Screen>
  );
}

function shortDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function rowLabel(o: Observation, baseline: boolean, comparable: Observation[]) {
  if (o.status === 'error') return { text: '실패', tone: color.text.danger };
  if (o.status !== 'done') return { text: '분석 중', tone: color.text.tertiary };
  if (baseline) return { text: '기준', tone: color.text.accent };
  if (comparable.includes(o)) return { text: '비교대상', tone: color.text.primary };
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
