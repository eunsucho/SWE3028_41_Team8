import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, Chip, NavBar, Notice, Screen, Text } from '@/components/ui';
import { backend, type Experiment } from '@/data';
import { color, palette, radius, space } from '@/theme/tokens';

const WASHED = [
  { hours: 3, label: '3시간 이내' },
  { hours: 9, label: '반나절' },
  { hours: 24, label: '하루' },
  { hours: 48, label: '이틀 이상' },
] as const;

const TAGS = ['음주', '수면 부족', '스트레스', '운동', '염색·펌'] as const;
const NONE = '해당 없음';

export default function Tags() {
  const params = useLocalSearchParams<{ uri: string; experimentId?: string; baseline?: string }>();
  const { uri } = params;
  const baseline = params.baseline === '1';
  const [washed, setWashed] = useState<number | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 진행 중인 실험이 있으면 이 기록을 실험에 넣을지 고른다 (기본: 넣음)
  const [running, setRunning] = useState<Experiment | null>(null);
  const [attach, setAttach] = useState(true);

  useEffect(() => {
    backend.listExperiments().then((list) => {
      const exp = params.experimentId ? list.find((e) => e.id === params.experimentId) : list.find((e) => e.status === 'running');
      setRunning(exp ?? null);
    }).catch(() => {});
  }, [params.experimentId]);

  function toggle(t: string) {
    if (t === NONE) return setTags(tags.includes(NONE) ? [] : [NONE]);
    const rest = tags.filter((x) => x !== NONE);
    setTags(rest.includes(t) ? rest.filter((x) => x !== t) : [...rest, t]);
  }

  async function submit() {
    if (washed == null || !uri) return;
    setBusy(true);
    setError(null);
    try {
      const experimentId = baseline ? params.experimentId : attach && running ? running.id : null;
      const obs = await backend.createObservation({
        imageUri: uri, washedHoursAgo: washed, tags: tags.filter((t) => t !== NONE), experimentId, baseline,
      });
      backend.track('analysis_requested', { washed, tags: tags.length, experiment: Boolean(experimentId), baseline });
      router.replace(`/analyzing/${obs.id}`);
    } catch {
      setError('사진을 올리지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
      setBusy(false);
    }
  }

  return (
    <Screen
      header={<NavBar title="" leading="back"
        onLeading={() => router.replace({ pathname: '/capture/camera', params: { experimentId: params.experimentId, baseline: params.baseline } })} />}
      footer={
        <>
          {error && <Text variant="caption" color={color.text.danger}>{error}</Text>}
          <Button label="결과 보기" onPress={submit} disabled={washed == null} loading={busy} />
        </>
      }>
      {uri && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Image source={{ uri }} style={{ width: 88, height: 88, borderRadius: 44, borderWidth: 3, borderColor: palette.violetSoft }} accessibilityLabel="방금 찍은 사진" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="headline">잘 찍었어요</Text>
            <Text variant="caption" color={color.text.secondary}>두 가지만 알려 주면 바로 살펴볼게요</Text>
          </View>
        </View>
      )}

      {baseline && running && (
        <Notice>
          <Text variant="caption" color={color.text.secondary}>{`'${running.product_name || running.title}' 해보기의 기준 사진으로 저장돼요.`}</Text>
        </Notice>
      )}
      {!baseline && running && running.status === 'running' && (
        <Pressable onPress={() => setAttach(!attach)} accessibilityRole="checkbox" accessibilityState={{ checked: attach }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: palette.lavender }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center',
            backgroundColor: attach ? palette.violet : '#FFFFFF', borderWidth: 1.5, borderColor: attach ? palette.violet : color.border.default }}>
            {attach && <Icon name="check" size={14} color={color.text.inverse} />}
          </View>
          <Text variant="label" style={{ flex: 1 }}>{`'${running.product_name || running.title}' 해보기 기록으로 남기기`}</Text>
        </Pressable>
      )}

      <Text variant="title2">머리 감은 지 얼마나 됐나요?</Text>
      <Text variant="caption" color={color.text.secondary}>
        {baseline ? '해보는 동안에도 이 시간과 비슷할 때 찍어야 비교돼요.' : '감은 시간이 비슷한 기록끼리 비교해야 정확해요.'}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
        {WASHED.map((w) => <Chip key={w.hours} label={w.label} selected={washed === w.hours} onPress={() => setWashed(w.hours)} />)}
      </View>
      <View style={{ height: space.xs }} />
      <Text variant="title2">최근 며칠, 해당하는 게 있나요?</Text>
      <Text variant="caption" color={color.text.secondary}>나중에 어떤 날 두피가 달랐는지 찾을 때 쓰여요.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
        {[...TAGS, NONE].map((t) => <Chip key={t} label={t} selected={tags.includes(t)} onPress={() => toggle(t)} />)}
      </View>
    </Screen>
  );
}
