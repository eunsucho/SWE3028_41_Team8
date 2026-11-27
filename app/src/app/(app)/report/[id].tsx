import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { SpotKey } from '@/capture/spots';
import { Character } from '@/components/Art';
import { Icon } from '@/components/Icon';
import { StepDots } from '@/components/onboarding/StepDots';
import { HeadMap } from '@/components/report/HeadMap';
import { SymptomLevels } from '@/components/report/SymptomLevels';
import { ScalpImage } from '@/components/ScalpImage';
import { Button, NavBar, Notice, Screen, SectionGap, Text } from '@/components/ui';
import { backend, type ExperimentDetail, type Observation } from '@/data';
import { recommendFor, useCatalogVersion } from '@/data/catalog';
import { experimentProgress } from '@/domain/experiment';
import { formatDate, washedLabel } from '@/domain/format';
import { ITEM_LABEL, type ItemKey } from '@/domain/items';
import { describeTrust } from '@/domain/report';
import { concernCheck } from '@/domain/firstTrial';
import { TYPE_NAME, typeDegrees } from '@/domain/scalpDegree';
import { isNoticeable, SYMPTOM, SYMPTOMS, symptomDegrees, symptomHeadline, todayHeadline } from '@/domain/symptoms';
import { useSession } from '@/state/session';
import { color, palette, radius, space } from '@/theme/tokens';

/** 촬영 결과 (2026-11-24 개편): 결론 + 지난번→오늘 캐릭터 → 증상 다섯 가지 → 자리별 사진 → 다음 할 일 */
export default function Report() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [obs, setObs] = useState<Observation | null>(null);
  const [showHeat, setShowHeat] = useState(true);
  const [exp, setExp] = useState<ExperimentDetail | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [spot, setSpot] = useState<SpotKey | null>(null);
  // 직전 기록. undefined = 아직 불러오는 중
  const [prevObs, setPrevObs] = useState<Observation | null | undefined>(undefined);
  useCatalogVersion(); // 성분 카드의 추천 증상이 카탈로그를 읽은 뒤 바뀌도록
  const { profile } = useSession();

  useEffect(() => {
    if (!id) return;
    backend.getObservation(id).then((o) => {
      setObs(o);
      if (o) backend.track('report_view', { experiment: Boolean(o.experiment_id) });
      if (o?.experiment_id) backend.getExperimentDetail(o.experiment_id).then(setExp).catch(() => {});
      if (o?.prev_observation_id) {
        backend.getObservation(o.prev_observation_id).then((p) => setPrevObs(p?.result ? p : null)).catch(() => setPrevObs(null));
      } else setPrevObs(null);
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

  const prevResult = prevObs?.result ?? null;
  const hasPrev = Boolean(obs.prev_observation_id) && prevResult != null;
  const deg = symptomDegrees(r);
  const prevDeg = hasPrev ? symptomDegrees(prevResult) : {};
  const today = todayHeadline(deg);
  const title = hasPrev ? symptomHeadline(typeDegrees(prevResult?.items), typeDegrees(r.items), undefined, '지난번') : today.title;
  const heatKey = Object.keys(r.heatmaps ?? {})[0] as ItemKey | undefined;
  const trust = describeTrust(r.quality, r.confidence);
  const isBaseline = Boolean(exp?.baselineIds.includes(obs.id));
  const expName = exp ? exp.experiment.product_name || exp.experiment.title : '';

  // 자리별: 지금은 정수리 한 장만 저장된다 (feature/multi-spot). 나머지 자리는 안 찍은 자리로
  const topSym = SYMPTOMS.filter((sy) => isNoticeable(deg[sy.key])).sort((a, b) => (deg[b.key] ?? 0) - (deg[a.key] ?? 0))[0];
  const spotColors: Partial<Record<SpotKey, string>> = { crown: topSym ? topSym.color : palette.violetPale };
  const shownSpot = spot ?? 'crown';
  const focusLabel = recommendFor(r.scalp_type).focus.map((k) => SYMPTOM[k].label).join('·');
  // 첫 기록(직전 기록 없음)이고 해보기 밖이면 첫 체험 흐름: 고민 확인 → 지금 쓰는 샴푸
  const firstTrial = !obs.prev_observation_id && !obs.experiment_id;
  const concern = concernCheck(profile?.concerns?.[0], deg);

  return (
    <Screen
      footer={firstTrial ? (
        <>
          <Button label="지금 쓰는 샴푸 알려 주기" onPress={() => router.push('/onboarding/shampoo')} />
          <Button variant="ghost" label="나중에 할게요" onPress={() => router.replace('/')} />
        </>
      ) : <Button label="확인" onPress={() => router.replace('/')} />}>
      {/* 맨 위 (시안 A2): 결론 한 문장 + 지난번 → 오늘 캐릭터 */}
      <View style={s.hero}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel="닫기"><Icon name="close" /></Pressable>
          <Text variant="caption" color={color.text.secondary}>{`${formatDate(obs.created_at)} · ${washedLabel(obs.washed_hours_ago)}`}</Text>
        </View>
        {firstTrial && <View style={{ marginTop: space.xs }}><StepDots step={2} /></View>}
        <View style={{ alignItems: 'center', gap: 4, marginTop: space.sm }}>
          <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }}>
            {firstTrial && concern ? concern.title : hasPrev ? '지난번과 비교' : '오늘 결과'}
          </Text>
          <Text variant="title1" style={{ textAlign: 'center', fontSize: 24, lineHeight: 32, letterSpacing: -0.3 }}>
            {firstTrial && concern ? concern.body.replace(/\.$/, '') : obs.prev_observation_id && prevObs === undefined ? ' ' : title.replace('\n', ' ')}
          </Text>
        </View>
        <View style={s.pair}>
          {hasPrev && (
            <>
              <View style={{ alignItems: 'center' }}>
                <Character type={prevObs?.result?.scalp_type} size={84} style={{ opacity: 0.55 }} />
                <Text variant="micro" color={color.text.tertiary}>{shortDate(prevObs!.created_at)}</Text>
              </View>
              <Icon name="chevron-right" size={22} color={palette.violetSoft} />
            </>
          )}
          <View style={{ alignItems: 'center' }}>
            <Character type={r.scalp_type} size={hasPrev ? 120 : 140} />
            <Text variant="micro" style={{ fontWeight: '700' }}>{`${shortDate(obs.created_at)} · ${TYPE_NAME[r.scalp_type ?? 'normal']}`}</Text>
          </View>
        </View>
      </View>

      {/* 첫 체험: 고민은 위 제목에서 답하고, 여기선 유형을 알려 준다 (ADR 0013) */}
      {firstTrial && (
        <View style={s.typeCard}>
          <Text variant="caption" color={palette.violet} style={{ fontWeight: '700' }}>내 두피 유형</Text>
          <Text style={s.typeName}>{TYPE_NAME[r.scalp_type ?? 'normal']}</Text>
          <Text variant="body" color={color.text.secondary} style={{ marginTop: 2 }}>{recommendFor(r.scalp_type).message}</Text>
        </View>
      )}

      {/* 증상 (시안 B3 → V1 네 칸 막대) */}
      <Text variant="title2">증상 다섯 가지</Text>
      <SymptomLevels deg={deg} prev={hasPrev ? prevDeg : undefined} />
      {hasPrev && obs.condition_match === false && (
        <Notice tone="warn">
          <Text variant="caption" color={color.text.secondary}>지난번과 머리 감은 시간이 달라요. 기름기·각질 비교는 참고용이에요.</Text>
        </Notice>
      )}
      {trust.level === 'low' && (
        <Notice>
          <Text variant="caption" color={color.text.secondary}>판단이 애매한 사진이에요. 다음에 같은 자리를 한 번 더 찍어 주세요.</Text>
        </Notice>
      )}

      {/* 자리별 (시안 C1 머리 지도) */}
      <SectionGap />
      <Text variant="title2">자리별 사진</Text>
      <HeadMap colors={spotColors} selected={shownSpot} onSelect={setSpot} />
      <Text variant="caption" color={color.text.tertiary} style={{ textAlign: 'center', marginTop: -space.xs }}>점선은 안 찍은 자리</Text>
      <ScalpImage imagePath={obs.image_path} heatmapPath={heatKey ? r.heatmaps?.[heatKey] : null} crop={r.crop} showHeatmap={showHeat} />
      {heatKey && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text variant="caption" color={color.text.secondary} style={{ flex: 1 }}>{`색칠한 곳: ${ITEM_LABEL[heatKey]} 많이 보인 곳`}</Text>
          <Button variant="ghost" label={showHeat ? '표시 끄기' : '표시 켜기'} onPress={() => setShowHeat(!showHeat)} style={{ height: 36, paddingHorizontal: space.xs }} />
        </View>
      )}
      {obs.tags.length > 0 && <Text variant="caption" color={color.text.secondary}>{`표시한 것: ${obs.tags.join(', ')}`}</Text>}

      {/* 마무리 (시안 D1 다음 할 일) */}
      <SectionGap />
      <Text variant="title2">다음 할 일</Text>
      {exp ? (
        <Pressable onPress={() => router.replace(`/experiments/${exp.experiment.id}`)} style={[s.next, { backgroundColor: palette.lavender }]} accessibilityRole="button">
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="caption" color={palette.violet} style={{ fontWeight: '700' }}>
              {isBaseline ? '해보기 기준 기록' : '해보기에 반영됨'}
            </Text>
            <Text variant="bodyStrong" numberOfLines={1}>{`${expName} · ${experimentProgress(exp.experiment).day}일째`}</Text>
          </View>
          <Icon name="chevron-right" size={20} color={color.text.tertiary} />
        </Pressable>
      ) : (
        <Pressable onPress={() => router.push('/experiments/new')} style={[s.next, { backgroundColor: palette.lavender }]} accessibilityRole="button">
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="caption" color={palette.violet} style={{ fontWeight: '700' }}>해보기</Text>
            <Text variant="bodyStrong">샴푸나 습관을 바꾸고 4주 비교</Text>
          </View>
          <Icon name="chevron-right" size={20} color={color.text.tertiary} />
        </Pressable>
      )}
      <Pressable onPress={() => router.navigate('/ingredients')} style={[s.next, { backgroundColor: color.bg.subtle }]} accessibilityRole="button">
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="caption" color={color.text.secondary} style={{ fontWeight: '700' }}>성분</Text>
          <Text variant="bodyStrong">{`${focusLabel}에 도움 되는 성분`}</Text>
        </View>
        <Icon name="chevron-right" size={20} color={color.text.tertiary} />
      </Pressable>

      <View style={{ height: space.md }} />
      <Button variant="ghost" label={confirmDelete ? '한 번 더 누르면 사진과 결과가 지워져요' : '이 기록 삭제'} onPress={remove}
        style={{ alignSelf: 'flex-start', height: 40, paddingHorizontal: 0 }} />
      <Text variant="micro" color={color.text.tertiary}>
        {`사진으로 살펴본 결과이고 의료 진단이 아니에요. 증상이 계속되면 피부과 진료를 받아 주세요. · ${r.model_version} / ${r.rule_version}`}
      </Text>
    </Screen>
  );
}

function shortDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

const s = StyleSheet.create({
  hero: { backgroundColor: palette.lavender, marginHorizontal: -space.lg, paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md, gap: space.xs,
    borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl },
  pair: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: space.sm, marginTop: space.xs },
  next: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.lg, padding: space.md },
  typeCard: { borderRadius: radius.lg, padding: space.lg, gap: 2, backgroundColor: palette.lavender },
  typeName: { fontSize: 28, lineHeight: 36, fontWeight: '800', letterSpacing: -0.5, color: color.text.primary },
});
