import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { GUTTER, PhotoFrame, PickList, Stage, Title, TopBar } from '@/components/onboarding/kit';
import { Button, Chip, Text } from '@/components/ui';
import { wasKeptAnyway } from '@/capture/scalpCheck';
import { placesWord, SPOTS, spotShots } from '@/capture/spots';
import { backend, type Experiment } from '@/data';
import { toLocalDateString } from '@/domain/experiment';
import { HABITS, habitsToTags, toggleHabit } from '@/domain/habits';
import { useFirstCapture } from '@/state/firstCapture';
import { color, soft, space } from '@/theme/tokens';

const WASHED = [
  { key: 3, label: '3시간 이내' },
  { key: 9, label: '반나절' },
  { key: 24, label: '하루' },
  { key: 48, label: '이틀 이상' },
];

/** 사진 확인 + 질문 (Figma 26번 9). 첫 촬영은 감은 시간만, 그다음부터는 평소 습관도 묻는다 */
export default function Tags() {
  const { uri, mode, spot } = useLocalSearchParams<{ uri: string; mode?: string; spot?: string }>();
  // 정밀 촬영: 찍은 자리마다 기록 하나. 앱을 껐다 켜서 사진 목록이 비었으면 이 사진만
  const shots = mode === 'full' && spotShots.list().length ? spotShots.list() : uri ? [uri] : [];
  // 올리다 끊겨 다시 누르면 이미 올린 자리는 건너뛴다
  const saved = useRef(new Map<string, string>());
  const first = useFirstCapture();
  const [washed, setWashed] = useState<number | null>(null);
  // 평소 습관 (고르지 않아도 된다)
  const [habits, setHabits] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 쓰는 제품이 있으면 이 기록은 저장할 때 자동으로 그 기간에 들어간다 (ADR 0011). 여기서는 알려 주기만 한다
  const [running, setRunning] = useState<Experiment | null>(null);

  useEffect(() => {
    const today = toLocalDateString(new Date());
    backend.listExperiments().then((list) => {
      setRunning(list.find((e) => e.status === 'running' && e.start_at <= today && today <= e.end_at) ?? null);
    }).catch(() => {});
  }, []);


  async function submit() {
    if (washed == null || !uri) return;
    setBusy(true);
    setError(null);
    try {
      for (const [i, shot] of shots.entries()) {
        const key = `${i}:${shot}`;
        if (saved.current.has(key)) continue;
        const obs = await backend.createObservation({ imageUri: shot, washedHoursAgo: washed, tags: habitsToTags(habits), keepAnyway: wasKeptAnyway(shot), site: shots.length > 1 ? SPOTS[i].key : (SPOTS[Number(spot) || 0] ?? SPOTS[0]).key });
        saved.current.set(key, obs.id);
        if (i === 0) backend.track('analysis_requested', { washed, habits: habitsToTags(habits).length, experiment: Boolean(obs.experiment_id), spots: shots.length });
      }
      const ids = shots.map((x, i) => saved.current.get(`${i}:${x}`)!);
      router.replace({ pathname: '/analyzing/[id]', params: { id: ids[0], ...(ids.length > 1 ? { ids: ids.join(',') } : {}) } });
    } catch {
      setError('사진을 올리지 못했어요. 인터넷 연결을 확인해 주세요.');
      setBusy(false);
    }
  }

  const reshoot = () => router.replace({ pathname: '/capture/camera', params: mode === 'full' ? { mode: 'full' } : { mode: 'quick', spot: spot ?? '0' } });
  return (
    <Stage top={<TopBar step={first ? 1 : undefined} onBack={reshoot} right="다시 찍기" onRight={reshoot} />}
      footer={
        <>
          {error && <Text variant="caption" color={color.text.danger} style={{ textAlign: 'center' }}>{error}</Text>}
          <Button label="결과 보기" onPress={submit} disabled={washed == null} loading={busy} />
        </>
      }>
      {uri && <View style={{ alignItems: 'center', paddingTop: 10, paddingBottom: space.sm }}><PhotoFrame uri={uri} width={206} frame={8} tilt={-3} caption={shots.length > 1 ? `${placesWord(shots.length)} 다 찍혔어요` : '잘 찍혔어요'} /></View>}
      {running && (
        <Text variant="caption" color={soft.violet} style={{ textAlign: 'center', marginTop: 8, marginHorizontal: GUTTER }}>
          {`'${running.product_name || running.title}'\n쓰는 기간 기록으로 저장돼요.`}
        </Text>
      )}
      <Title sub="감은 시간이 비슷한 기록끼리 비교해요.">머리 감은 지 얼마나 됐나요?</Title>
      <PickList rows={WASHED} value={washed} onChange={setWashed} />
      {first === false && (
        <View style={{ paddingHorizontal: GUTTER, paddingTop: space.xl, gap: 4 }}>
          <Text variant="title2" style={{ fontSize: 18 }}>평소 습관이 있나요?</Text>
          <Text variant="label" color={soft.sub} style={{ fontWeight: '400' }}>해당되는 걸 모두 골라 주세요. 건너뛰어도 돼요.</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.sm }}>
            {HABITS.map((h) => <Chip key={h} label={h} selected={habits.includes(h)} onPress={() => setHabits((cur) => toggleHabit(cur, h))} />)}
          </View>
        </View>
      )}
    </Stage>
  );
}
