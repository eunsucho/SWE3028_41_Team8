import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { ScalpImage } from '@/components/ScalpImage';
import { Button, Card, Divider, NavBar, Notice, Screen, SeverityBadge, Text } from '@/components/ui';
import { backend, type ExperimentDetail, type Observation } from '@/data';
import { BASELINE_TARGET } from '@/domain/experiment';
import { formatDate, washedLabel } from '@/domain/format';
import { CHANGE_LABEL, ITEM_DESCRIPTION, ITEM_LABEL, ITEM_ORDER, SCALP_TYPE_LABEL, type Change, type ItemKey } from '@/domain/items';
import { buildHeadline, countChanges, describeTrust, subjectParticle } from '@/domain/report';
import { scalpTypeBasis } from '@/domain/scalpType';
import { color, space } from '@/theme/tokens';


const CHANGE_COLOR: Record<Change, string> = {
  improved: color.status.improved,
  worsened: color.status.worsened,
  same: color.text.tertiary,
};

export default function Report() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [obs, setObs] = useState<Observation | null>(null);
  const [showHeat, setShowHeat] = useState(true);
  const [exp, setExp] = useState<ExperimentDetail | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!id) return;
    backend.getObservation(id).then((o) => {
      setObs(o);
      if (o) backend.track('report_view', { experiment: Boolean(o.experiment_id) });
      if (o?.experiment_id) backend.getExperimentDetail(o.experiment_id).then(setExp).catch(() => {});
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

  const hasPrev = Boolean(obs.prev_observation_id);
  const changes = (obs.changes ?? {}) as Record<string, Change>;
  const counts = countChanges(changes);
  const items = ITEM_ORDER.filter((k) => r.items?.[k]);
  const heatKey = Object.keys(r.heatmaps ?? {})[0] as ItemKey | undefined;
  const trust = describeTrust(r.quality, r.confidence);
  const isBaseline = Boolean(exp?.baselineIds.includes(obs.id));
  const needAnotherBaseline = isBaseline && exp!.experiment.status === 'running' && exp!.baselineIds.length < BASELINE_TARGET;

  return (
    <Screen
      header={<NavBar title={formatDate(obs.created_at)} leading="close" onLeading={close} />}
      footer={
        <>
          {needAnotherBaseline && (
            <Button label="기준 사진 한 장 더 찍기" icon="camera"
              onPress={() => router.replace({ pathname: '/capture/camera', params: { experimentId: exp!.experiment.id, baseline: '1' } })} />
          )}
          {exp && !needAnotherBaseline && (
            <Button label="실험 진행 보기" onPress={() => router.replace(`/experiments/${exp.experiment.id}`)} />
          )}
          <Button variant="secondary" label="홈으로" onPress={() => router.replace('/')} />
        </>
      }>
      {exp && (
        <Notice>
          <Text variant="caption" color={color.text.secondary}>
            {isBaseline
              ? `'${exp.experiment.title}' 실험의 기준 사진 (${exp.baselineIds.length}/${BASELINE_TARGET})`
              : `'${exp.experiment.title}' 실험 기록이에요`}
          </Text>
        </Notice>
      )}
      <Text variant="caption" color={color.text.secondary}>
        {`${washedLabel(obs.washed_hours_ago)}${obs.tags.length ? ` · ${obs.tags.join(', ')}` : ''}`}
      </Text>
      <Text variant="title1">{buildHeadline(changes, hasPrev)}</Text>

      {hasPrev && obs.condition_match === false && (
        <Notice tone="warn">
          <Text variant="caption" color={color.text.secondary}>
            지난 기록과 머리 감은 시간이 달라요. 피지·각질은 감은 시간에 따라 달라지니 비교는 참고만 해 주세요.
          </Text>
        </Notice>
      )}
      {trust.level === 'low' && (
        <Notice>
          <Text variant="caption" color={color.text.secondary}>이번 사진은 판단이 애매한 부분이 있어요. 다음에 같은 자리를 한 번 더 찍어 보세요.</Text>
        </Notice>
      )}

      {hasPrev && (
        <View style={{ flexDirection: 'row', gap: space.xs }}>
          {(['improved', 'worsened', 'same'] as const).map((c) => (
            <Card key={c} tone="subtle" style={{ flex: 1, padding: space.md, gap: 2 }}>
              <Text variant="caption" color={color.text.secondary}>{CHANGE_LABEL[c]}</Text>
              <Text variant="title2" color={c === 'same' ? color.text.primary : CHANGE_COLOR[c]}>{`${counts[c]}개`}</Text>
            </Card>
          ))}
        </View>
      )}

      <ScalpImage imagePath={obs.image_path} heatmapPath={heatKey ? r.heatmaps?.[heatKey] : null} crop={r.crop} showHeatmap={showHeat} />
      {heatKey && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text variant="caption" color={color.text.secondary}>{`표시된 곳: ${ITEM_LABEL[heatKey]}${subjectParticle(ITEM_LABEL[heatKey])} 가장 많이 보인 부위`}</Text>
          <Button variant="ghost" label={showHeat ? '표시 끄기' : '표시 켜기'} onPress={() => setShowHeat(!showHeat)}
            style={{ height: 36, paddingHorizontal: space.xs }} />
        </View>
      )}

      <View style={{ flexDirection: 'row', gap: space.xs }}>
        <Card tone="subtle" style={{ flex: 1, padding: space.md, gap: 2 }}>
          <Text variant="caption" color={color.text.secondary}>사진 상태</Text>
          <Text variant="label">{trust.photo}</Text>
        </Card>
        <Card tone="subtle" style={{ flex: 1, padding: space.md, gap: 2 }}>
          <Text variant="caption" color={color.text.secondary}>판단 확신</Text>
          <Text variant="label">{trust.confidence}</Text>
        </Card>
      </View>

      {r.scalp_type && (
        <Card tone="accent">
          <Text variant="caption" color={color.text.secondary}>이번 사진으로 본 두피 타입</Text>
          <Text variant="headline">{SCALP_TYPE_LABEL[r.scalp_type]}</Text>
          <Text variant="caption" color={color.text.secondary}>
            {(() => {
              const basis = scalpTypeBasis(r.scalp_type, r.items);
              return basis.length ? `${basis.join(' · ')}${subjectParticle(basis[basis.length - 1])} 보여서 이렇게 분류했어요` : '눈에 띄는 증상이 없어요';
            })()}
          </Text>
          <Text variant="micro" color={color.text.tertiary}>분류 기준: AI Hub 한국인 두피 상태 이미지 가이드라인 8종</Text>
        </Card>
      )}

      <Text variant="headline">항목별 결과</Text>
      <View>
        {items.map((k, i) => {
          const it = r.items![k];
          const ch = changes[k];
          return (
            <View key={k}>
              {i > 0 && <Divider />}
              <View style={{ paddingVertical: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong" color={it.reference_only ? color.text.secondary : color.text.primary}>
                    {it.reference_only ? `${ITEM_LABEL[k]} (참고)` : ITEM_LABEL[k]}
                  </Text>
                  <Text variant="caption" color={color.text.tertiary}>{ITEM_DESCRIPTION[k]}</Text>
                </View>
                {ch && !it.reference_only && <Text variant="label" color={CHANGE_COLOR[ch]}>{CHANGE_LABEL[ch]}</Text>}
                <SeverityBadge grade={it.grade} muted={it.reference_only} />
              </View>
            </View>
          );
        })}
      </View>

      <Button variant="ghost" label={confirmDelete ? '한 번 더 누르면 사진과 결과가 지워져요' : '이 기록 삭제'} onPress={remove}
        style={{ alignSelf: 'flex-start', height: 40, paddingHorizontal: 0 }} />
      <Text variant="caption" color={color.text.tertiary}>
        {`두피로그는 의료 진단이 아니에요. 증상이 계속되면 피부과 진료를 받아 주세요. · ${r.model_version} / ${r.rule_version}`}
      </Text>
    </Screen>
  );
}
