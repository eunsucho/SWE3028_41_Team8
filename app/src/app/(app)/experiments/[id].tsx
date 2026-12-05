import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, Share, StyleSheet, View } from 'react-native';

import { openCapture } from '@/capture/openCapture';
import { Doppel } from '@/components/Doppel';
import { COLOR_OF, HAIR_OF } from '@/components/doppel/shapes';
import { ChangeProp } from '@/components/home/ChangeProp';
import { Icon } from '@/components/Icon';
import { LineChart } from '@/components/LineChart';
import { Room, Stage, TextButton, Title, TopBar } from '@/components/onboarding/kit';
import { ScalpImage, ScalpThumb } from '@/components/ScalpImage';
import { Button, Text } from '@/components/ui';
import { findProduct, ingredient, recommendFor, useCatalogVersion } from '@/data/catalog';
import { changeWord, deltaLabel, displayDegrees, isSevere, scoreGap, SYMPTOM, SYMPTOMS, symptomDegrees, symptomHeadline, symptomScore, verdictOf, type SymptomKey } from '@/domain/symptoms';
import { backend, type ExperimentDetail, type Observation } from '@/data';
import {
  CHANGE_TYPE_LABEL,
  experimentProgress,
  experimentShareText,
  formatShortDate,
  MIN_COMPARABLE,
  parseLocalDate,
  summarizeExperiment,
  toLocalDateString,
} from '@/domain/experiment';
import { formatDate, washedLabel } from '@/domain/format';
import { palette, soft, space } from '@/theme/tokens';

export default function ExperimentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [detail, setDetail] = useState<ExperimentDetail | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<'change' | 'photo'>('change');
  const [openInfo, setOpenInfo] = useState(false);
  const [ending, setEnding] = useState<'no' | 'sure' | 'failed'>('no');
  const [hop, setHop] = useState(0);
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
      <Stage top={<TopBar />}>
        {loaded && <Title>찾을 수 없어요</Title>}
      </Stage>
    );
  }

  const { experiment: exp, observations, baselineIds } = detail;
  const running = exp.status === 'running';
  const progress = experimentProgress(exp);
  const summary = summarizeExperiment(observations, baselineIds);
  const isBaseline = new Set(baselineIds);
  // 기준 기록이 없으면 이 기간에 처음 찍는 기록이 기준이 된다 (ADR 0011)
  const noBaseline = summary.status === 'need_baseline';
  const firstBaseline = observations.find((o) => isBaseline.has(o.id) && o.status === 'done');
  const latest = summary.comparable[summary.comparable.length - 1];
  const showResult = summary.status === 'ok' || summary.status === 'too_few';

  // 그만 쓰면 오늘까지로 정리한다 (끝을 미리 정하지 않음, 11/29)
  async function end() {
    if (ending !== 'sure') return setEnding('sure');
    try {
      await backend.setExperimentStatus(exp.id, 'finished', toLocalDateString(new Date()));
      backend.track('experiment_end', { day: progress.day });
      load();
    } catch {
      setEnding('failed');
    }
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
  const scalp = lastDone ? (lastDone.result?.scalp_type ?? 'normal') : null;
  const hair = scalp ? HAIR_OF[scalp] : null;
  const since = formatShortDate(parseLocalDate(exp.start_at));
  return (
    <Stage top={<TopBar title={CHANGE_TYPE_LABEL[exp.change_type]} />} footer={running ? (
      <>
        <Button label="오늘 기록하기" icon="camera" onPress={openCapture} />
        <TextButton label={ending === 'sure' ? '한 번 더 누르면 오늘까지로 정리돼요' : ending === 'failed' ? '정리하지 못했어요. 다시 눌러 주세요' : `이제 안 ${exp.change_type === 'habit' ? '해요' : '써요'}`} onPress={end} />
      </>
    ) : (
      <Button label="바꾼 것 새로 알려주기" onPress={() => router.replace('/experiments/new')} />
    )}>
      {/* 바꾼 것 + 며칠째: 바꾼 것 알려주기 화면과 같은 방 */}
      <Title size={23}>{exp.product_name || exp.title}</Title>
      <View style={st.room}>
        <Room height={196} floor={56} radius={30} char={
          <View style={st.pair}>
            <Pressable onPress={() => setHop((v) => v + 1)} accessibilityLabel="두플갱어">
              <Doppel width={142} blank={!scalp} expr="hello" hair={isSevere(displayDegrees(lastDone?.result).oil) ? 'droop' : (hair?.style ?? null)} colors={hair?.colors}
                hop={hop} snow={scalp === 'dandruff'} blush={scalp === 'sensitive' || scalp === 'seborrheic'} shadow={0.3} />
            </Pressable>
            <View style={{ width: 84, alignItems: 'center' }}><ChangeProp type={exp.change_type} height={exp.change_type === 'habit' ? 92 : 108} /></View>
          </View>
        } />
      </View>
      <Text style={st.days}>{running ? `${progress.day}일째 ${exp.change_type === 'habit' ? '하는' : '쓰는'} 중` : `${since}부터 ${formatShortDate(parseLocalDate(exp.end_at))}까지 썼어요`}</Text>
      {running && <Text variant="body" style={{ textAlign: 'center' }}>{`${since}에 시작했어요`}</Text>}

      {/* 탭: 변화 · 사진 */}
      <View style={st.tabs}>
        {(['change', 'photo'] as const).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} style={[st.tab, tab === t && { backgroundColor: palette.ink }]} accessibilityRole="tab" accessibilityState={{ selected: tab === t }}>
            <Text variant="label" color={tab === t ? '#FFFFFF' : palette.ink} style={{ fontWeight: tab === t ? '700' : '500' }}>{t === 'change' ? '변화' : '사진'}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'change' && (
        <View style={{ gap: space.sm }}>
          {noBaseline && (
            <View style={st.card}>
              <Text variant="headline">바꾸기 전 기록이 없어요</Text>
              <Text variant="body">오늘 찍는 기록부터 비교할게요.</Text>
            </View>
          )}
          {summary.status === 'no_records' && (
            <View style={st.card}>
              <Text variant="headline">아직 비교할 기록이 없어요</Text>
              <Text variant="body">{`한 번 더 찍으면\n${firstBaseline ? formatShortDate(new Date(firstBaseline.created_at)) : '처음'} 기록과 비교해 드릴게요.`}</Text>
            </View>
          )}
          {showResult && (
            <>
              <View style={st.card}>
                <Text variant="headline" style={{ fontSize: 19, lineHeight: 27 }}>{symptomHeadline(summary.baseline, summary.current, summary.threshold).replace(/(보다|줄고,|비교해) /, '$1\n')}</Text>
                <Text variant="label">{summary.status === 'too_few'
                  ? `아직 ${summary.comparable.length}번 찍었어요.\n${MIN_COMPARABLE}번부터 믿을 만해져요.`
                  : `같은 자리를 ${summary.comparable.length + baseObs.length}번 찍어서 비교했어요`}</Text>
                <View style={{ height: space.xs }} />
                <LineChart
                  xLabels={points.map((p) => p.label)}
                  nextSlot={running}
                  series={focus.map((k) => {
                    const b = summary.baseline[SYMPTOM[k].type];
                    const c = summary.current[SYMPTOM[k].type];
                    const tag = b != null && c != null ? deltaLabel(b, c, summary.threshold) : null;
                    return {
                      label: SYMPTOM[k].label, color: COLOR_OF[k], textColor: palette.ink,
                      values: points.map((p) => { const v = p.deg(k); return v == null ? null : symptomScore(v); }),
                      endTag: tag ?? '그대로', endTagTone: tag ? (tag.startsWith('−') ? 'worse' : 'better') : 'same',
                    };
                  })}
                />
              </View>
              <View style={[st.card, { paddingVertical: 8, gap: 0 }]}>
                {others.map((sy, i) => {
                  const b = summary.baseline[sy.type];
                  const c = summary.current[sy.type];
                  if (b == null || c == null) return null;
                  const ch = changeWord(b, c, summary.threshold);
                  return (
                    <View key={sy.key} style={[st.other, i > 0 && st.line]}>
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: COLOR_OF[sy.key] }} />
                      <Text variant="bodyStrong" style={{ width: 56 }}>{sy.label}</Text>
                      <Text variant="label">{verdictOf(c)}</Text>
                      <View style={{ flex: 1 }} />
                      <Text variant="label" color={ch.tone === 'same' ? palette.ink : ch.tone === 'better' ? soft.violet : palette.rose} style={{ fontWeight: ch.tone === 'same' ? '500' : '700' }}>{ch.word}</Text>
                    </View>
                  );
                })}
              </View>
              <Text variant="caption" color={soft.sub} style={st.note}>
                {`점수는 40~100점이고 높을수록 좋아요.\n±${scoreGap(summary.threshold)}점보다 크게 바뀐 것만 알려드려요.`}
              </Text>
            </>
          )}
          {product && product.look.length > 0 && (
            <View style={[st.card, { paddingVertical: 8, gap: 0 }]}>
              {product.look.map((k, i) => (
                <Pressable key={k} onPress={() => router.push(`/ingredient/${k}`)} style={[st.ing, i > 0 && st.line]} accessibilityRole="button">
                  {ingredient(k)?.icon ? <Image source={ingredient(k)!.icon!} style={{ width: 36, height: 36 }} /> : null}
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong">{ingredient(k)?.name ?? k}</Text>
                    {ingredient(k)?.short ? <Text variant="caption">{ingredient(k)!.short}</Text> : null}
                  </View>
                  <Icon name="chevron-right" size={18} color={soft.sub} />
                </Pressable>
              ))}
              <Pressable onPress={() => setOpenInfo(!openInfo)} style={[st.ing, st.line]} accessibilityRole="button" accessibilityState={{ expanded: openInfo }}>
                <Text variant="bodyStrong" style={{ flex: 1 }}>성분 모두 보기</Text>
                <Icon name={openInfo ? 'chevron-up' : 'chevron-down'} size={18} color={soft.sub} />
              </Pressable>
              {openInfo && (
                <View style={{ gap: 6, paddingBottom: space.sm }}>
                  <Text variant="label">{product.caution.includes('sls') ? '강한 세정 성분이 들어 있어요' : '강한 세정 성분은 없어요'}</Text>
                  <Text variant="label">{product.caution.includes('mit') ? '보존제 알레르기 성분이 들어 있어요' : '보존제 알레르기 성분은 없어요'}</Text>
                  {product.caution.includes('fragrance') && <Text variant="label">향료가 들어 있어요</Text>}
                  <Text variant="caption" color={soft.sub} style={{ marginTop: 4 }}>{product.ingredients.join(', ')}</Text>
                </View>
              )}
            </View>
          )}
          {showResult && (
            <TextButton label="결과 공유하기" onPress={() => {
              backend.track('experiment_share');
              Share.share({ message: experimentShareText(exp.title, progress.day, summary) }).catch(() => {});
            }} />
          )}
        </View>
      )}

      {tab === 'photo' && (
        <View style={{ gap: space.sm }}>
          {firstBaseline && latest && (
            <View style={[st.card, { flexDirection: 'row', gap: space.sm, paddingHorizontal: 14, paddingTop: 14 }]}>
              {([['처음', firstBaseline], ['지금', latest]] as const).map(([label, o]) => (
                <View key={label} style={{ flex: 1, gap: 8, alignItems: 'center' }}>
                  <ScalpImage imagePath={o.image_path} />
                  <Text variant="label"><Text variant="label" style={{ fontWeight: '700' }}>{label}</Text>{` ${formatShortDate(new Date(o.created_at))}`}</Text>
                </View>
              ))}
            </View>
          )}
          <View style={[st.card, { paddingVertical: 8, gap: 0 }]}>
            {observations.length === 0 && <Text variant="body" style={{ paddingVertical: space.sm }}>아직 찍은 사진이 없어요.</Text>}
            {[...observations].reverse().map((o, i) => <RecordRow key={o.id} o={o} line={i > 0} label={rowLabel(o, isBaseline.has(o.id))} />)}
          </View>
        </View>
      )}
    </Stage>
  );
}

function shortDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function rowLabel(o: Observation, baseline: boolean) {
  if (o.status === 'error') return '실패';
  if (o.status !== 'done') return '분석 중';
  return baseline ? '바꾸기 전' : '';
}

function RecordRow({ o, label, line }: { o: Observation; label: string; line: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(o.status === 'done' ? `/report/${o.id}` : `/analyzing/${o.id}`)} style={[st.ing, line && st.line]}>
      <ScalpThumb imagePath={o.image_path} size={48} wide />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{formatDate(o.created_at)}</Text>
        <Text variant="caption">{washedLabel(o.washed_hours_ago)}</Text>
      </View>
      {label ? <Text variant="label">{label}</Text> : null}
      <Icon name="chevron-right" size={18} color={soft.sub} />
    </Pressable>
  );
}

const st = StyleSheet.create({
  room: { marginHorizontal: 20, borderRadius: 30, boxShadow: soft.shadow },
  pair: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  days: { marginTop: 20, fontSize: 19, lineHeight: 27, fontWeight: '700', letterSpacing: -0.5, color: palette.ink, textAlign: 'center' },
  tabs: { flexDirection: 'row', alignSelf: 'center', gap: 4, marginTop: 20, marginBottom: 16, padding: 4, borderRadius: 24, backgroundColor: '#E9E6F0' },
  tab: { minWidth: 92, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  card: { marginHorizontal: 20, backgroundColor: '#FFFFFF', borderRadius: 26, padding: 20, gap: 4, boxShadow: soft.shadow },
  line: { borderTopWidth: 1, borderTopColor: soft.hair },
  ing: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 60, paddingVertical: 8 },
  other: { flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 50 },
  note: { textAlign: 'center', marginVertical: 4 },
});
