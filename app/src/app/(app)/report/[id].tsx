import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Character } from '@/components/Art';
import { Icon } from '@/components/Icon';
import { ScalpImage } from '@/components/ScalpImage';
import { Button, Divider, NavBar, Notice, Pill, Screen, SectionGap, SeverityBadge, Text } from '@/components/ui';
import { backend, type ExperimentDetail, type Observation } from '@/data';
import { BASELINE_TARGET, experimentProgress } from '@/domain/experiment';
import { formatDate, washedLabel } from '@/domain/format';
import { ITEM_LABEL, type AnalysisResult, type ItemKey } from '@/domain/items';
import { describeTrust, subjectParticle } from '@/domain/report';
import { DEGREE_LABEL, TYPE_DESCRIPTION, TYPE_NAME, typeDegrees, typeRows } from '@/domain/scalpDegree';
import { scalpTypeBasis } from '@/domain/scalpType';
import { changeWord, isNoticeable, SYMPTOMS, symptomDegrees, symptomHeadline, todayHeadline, verdictOf } from '@/domain/symptoms';
import { color, palette, radius, space } from '@/theme/tokens';

/** 촬영 결과 (Figma RS1): 오늘 결과 한 줄 → 지난번과 비교 → 사진 → 자세히 */
export default function Report() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [obs, setObs] = useState<Observation | null>(null);
  const [showHeat, setShowHeat] = useState(true);
  const [exp, setExp] = useState<ExperimentDetail | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [openTypes, setOpenTypes] = useState(false);
  // 직전 기록 결과. undefined = 아직 불러오는 중
  const [prevResult, setPrevResult] = useState<AnalysisResult | null | undefined>(undefined);

  useEffect(() => {
    if (!id) return;
    backend.getObservation(id).then((o) => {
      setObs(o);
      if (o) backend.track('report_view', { experiment: Boolean(o.experiment_id) });
      if (o?.experiment_id) backend.getExperimentDetail(o.experiment_id).then(setExp).catch(() => {});
      if (o?.prev_observation_id) {
        backend.getObservation(o.prev_observation_id).then((p) => setPrevResult(p?.result ?? null)).catch(() => setPrevResult(null));
      } else setPrevResult(null);
    });
  }, [id]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  async function remove() {
    if (!confirmDelete) return setConfirmDelete(true);
    await backend.deleteObservation(id!);
    backend.track('record_delete');
    close();
  }

  const r = obs?.result;
  if (!obs || !r) {
    return <Screen header={<NavBar leading="close" onLeading={close} />}><Text color={color.text.secondary}>불러오는 중…</Text></Screen>;
  }

  const hasPrev = Boolean(obs.prev_observation_id) && prevResult != null;
  const deg = symptomDegrees(r);
  const prevDeg = hasPrev ? symptomDegrees(prevResult) : {};
  const today = todayHeadline(deg);
  const title = hasPrev ? symptomHeadline(typeDegrees(prevResult?.items), typeDegrees(r.items), undefined, '지난번') : today.title;
  const heatKey = Object.keys(r.heatmaps ?? {})[0] as ItemKey | undefined;
  const trust = describeTrust(r.quality, r.confidence);
  const isBaseline = Boolean(exp?.baselineIds.includes(obs.id));
  const needAnotherBaseline = isBaseline && exp!.experiment.status === 'running' && exp!.baselineIds.length < BASELINE_TARGET;
  const expName = exp ? exp.experiment.product_name || exp.experiment.title : '';
  const rows = typeRows(r);

  return (
    <Screen
      footer={
        <>
          {needAnotherBaseline && (
            <Button label="기준 사진 한 장 더 찍기" icon="camera"
              onPress={() => router.replace({ pathname: '/capture/camera', params: { experimentId: exp!.experiment.id, baseline: '1' } })} />
          )}
          <Button variant={needAnotherBaseline ? 'secondary' : 'primary'} label="확인" onPress={() => router.replace('/')} />
        </>
      }>
      <View style={s.hero}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel="닫기"><Icon name="close" /></Pressable>
          <Text variant="caption" color={color.text.secondary}>{`${formatDate(obs.created_at)} · ${washedLabel(obs.washed_hours_ago)}`}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <View style={{ flex: 1, gap: 4, paddingBottom: space.md }}>
            <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }}>{hasPrev ? '지난번과 비교' : '오늘 결과'}</Text>
            <Text variant="title1" style={{ fontSize: 25, lineHeight: 33 }}>{obs.prev_observation_id && prevResult === undefined ? ' ' : title}</Text>
            <Text variant="caption" color={color.text.secondary}>{hasPrev ? `오늘은 ${today.title.replace('\n', ' ')}` : today.rest}</Text>
          </View>
          <Character type={r.scalp_type} size={130} />
        </View>
        {exp && (
          <Pressable onPress={() => router.replace(`/experiments/${exp.experiment.id}`)} style={s.expCard} accessibilityRole="button">
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="label" style={{ fontWeight: '700' }}>
                {isBaseline ? `기준 사진 ${exp.baselineIds.length}/${BASELINE_TARGET}장 찍었어요` : '해보기에 반영했어요'}
              </Text>
              <Text variant="caption" color={color.text.secondary} numberOfLines={1}>
                {`${expName} · ${experimentProgress(exp.experiment).day}일째`}
              </Text>
            </View>
            <Text variant="headline" color={color.text.tertiary}>›</Text>
          </Pressable>
        )}
      </View>

      {hasPrev && obs.condition_match === false && (
        <Notice tone="warn">
          <Text variant="caption" color={color.text.secondary}>지난 기록과 머리 감은 시간이 달라요. 기름기·각질은 감은 시간에 따라 달라지니 비교는 참고만 해 주세요.</Text>
        </Notice>
      )}
      {trust.level === 'low' && (
        <Notice>
          <Text variant="caption" color={color.text.secondary}>이번 사진은 판단이 애매한 부분이 있어요. 다음에 같은 자리를 한 번 더 찍어 보세요.</Text>
        </Notice>
      )}

      <Text variant="title2">{hasPrev ? '지난번과 비교' : '오늘 상태'}</Text>
      <View>
        {SYMPTOMS.map((sy, i) => {
          const v = deg[sy.key];
          if (v == null) return null;
          const p = prevDeg[sy.key];
          const ch = p != null ? changeWord(p, v) : null;
          return (
            <View key={sy.key}>
              {i > 0 && <Divider />}
              <View style={s.row}>
                <View style={[s.dot, { backgroundColor: sy.color }]} />
                <Text variant="bodyStrong" style={{ width: 56 }}>{sy.label}</Text>
                <Pill label={verdictOf(v)} bg={isNoticeable(v) ? palette.pinkSubtle : color.bg.subtle} fg={isNoticeable(v) ? palette.rose : color.text.secondary} />
                <View style={{ flex: 1 }} />
                {ch && (
                  <Text variant="label" style={{ fontWeight: ch.tone === 'same' ? '500' : '700' }}
                    color={ch.tone === 'same' ? color.text.tertiary : ch.tone === 'better' ? palette.violet : palette.rose}>{ch.word}</Text>
                )}
              </View>
            </View>
          );
        })}
      </View>

      <SectionGap />
      <Text variant="title2">찍은 사진</Text>
      <ScalpImage imagePath={obs.image_path} heatmapPath={heatKey ? r.heatmaps?.[heatKey] : null} crop={r.crop} showHeatmap={showHeat} />
      {heatKey && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text variant="caption" color={color.text.secondary} style={{ flex: 1 }}>{`표시된 곳: ${ITEM_LABEL[heatKey]}${subjectParticle(ITEM_LABEL[heatKey])} 가장 많이 보인 부위`}</Text>
          <Button variant="ghost" label={showHeat ? '표시 끄기' : '표시 켜기'} onPress={() => setShowHeat(!showHeat)} style={{ height: 36, paddingHorizontal: space.xs }} />
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: space.xs }}>
        <View style={s.stat}><Text variant="caption" color={color.text.secondary}>사진 상태</Text><Text variant="label">{trust.photo}</Text></View>
        <View style={s.stat}><Text variant="caption" color={color.text.secondary}>판단 확신</Text><Text variant="label">{trust.confidence}</Text></View>
      </View>
      {obs.tags.length > 0 && <Text variant="caption" color={color.text.secondary}>{`표시한 것: ${obs.tags.join(', ')}`}</Text>}

      <SectionGap />
      <Pressable onPress={() => setOpenTypes(!openTypes)} style={{ flexDirection: 'row', alignItems: 'center' }} accessibilityRole="button">
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="headline">{r.scalp_type ? `두피 유형: ${TYPE_NAME[r.scalp_type]}` : '두피 유형'}</Text>
          <Text variant="caption" color={color.text.secondary}>
            {(() => {
              if (!r.scalp_type) return 'AI Hub 두피 가이드라인 8종 기준';
              const basis = scalpTypeBasis(r.scalp_type, r.items);
              return basis.length ? `${basis.join(' · ')}${subjectParticle(basis[basis.length - 1])} 보여서 이렇게 분류했어요` : '눈에 띄는 증상이 없어요';
            })()}
          </Text>
        </View>
        <Icon name={openTypes ? 'chevron-up' : 'chevron-down'} size={20} color={color.text.secondary} />
      </Pressable>
      {openTypes && (
        <View>
          {rows.map((row, i) => (
            <View key={row.type}>
              {i > 0 && <Divider />}
              <View style={{ paddingVertical: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong" color={row.reference ? color.text.secondary : color.text.primary}>
                    {`${TYPE_NAME[row.type]}${row.reference ? ' (참고)' : ''}${row.main ? ' · 대표' : ''}`}
                  </Text>
                  <Text variant="caption" color={color.text.tertiary}>{TYPE_DESCRIPTION[row.type]}</Text>
                </View>
                <SeverityBadge grade={row.level} label={DEGREE_LABEL[row.level]} muted={row.reference} dotGrade={row.type === 'normal' ? 0 : row.level} />
              </View>
            </View>
          ))}
          <Text variant="micro" color={color.text.tertiary}>AI가 본 6가지 증상(각질·피지·홍반·농포·비듬·탈모)으로 타입마다 얼마나 해당하는지 계산했어요.</Text>
        </View>
      )}

      <Button variant="ghost" label={confirmDelete ? '한 번 더 누르면 사진과 결과가 지워져요' : '이 기록 삭제'} onPress={remove}
        style={{ alignSelf: 'flex-start', height: 40, paddingHorizontal: 0 }} />
      <Text variant="micro" color={color.text.tertiary}>
        {`사진으로 살펴본 결과예요. 의료 진단이 아니에요. 증상이 계속되면 피부과 진료를 받아 주세요. · ${r.model_version} / ${r.rule_version}`}
      </Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: palette.lavender, marginHorizontal: -space.lg, paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.lg, gap: space.xs },
  expCard: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: '#FFFFFF', borderRadius: radius.md, padding: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  stat: { flex: 1, backgroundColor: color.bg.subtle, borderRadius: radius.md, padding: space.md, gap: 2 },
});
