import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, View } from 'react-native';

import { Button, Chip, NavBar, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { color, radius, space } from '@/theme/tokens';

const WASHED = [
  { hours: 3, label: '3시간 이내' },
  { hours: 9, label: '반나절' },
  { hours: 24, label: '하루' },
  { hours: 48, label: '이틀 이상' },
] as const;

const TAGS = ['음주', '수면 부족', '스트레스', '운동', '염색·펌'] as const;
const NONE = '해당 없음';

export default function Tags() {
  const { uri } = useLocalSearchParams<{ uri: string }>();
  const [washed, setWashed] = useState<number | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      const obs = await backend.createObservation({ imageUri: uri, washedHoursAgo: washed, tags: tags.filter((t) => t !== NONE) });
      router.replace(`/analyzing/${obs.id}`);
    } catch {
      setError('사진을 올리지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
      setBusy(false);
    }
  }

  return (
    <Screen
      header={<NavBar title="촬영 조건" leading="back" onLeading={() => router.replace('/capture/camera')} />}
      footer={
        <>
          {error && <Text variant="caption" color={color.text.danger}>{error}</Text>}
          <Button label="분석하기" onPress={submit} disabled={washed == null} loading={busy} />
        </>
      }>
      {uri && <Image source={{ uri }} style={{ width: 96, height: 96, borderRadius: radius.md }} accessibilityLabel="방금 찍은 사진" />}
      <Text variant="headline">머리 감은 지 얼마나 됐나요? (필수)</Text>
      <Text variant="caption" color={color.text.secondary}>감은 시간이 비슷한 기록끼리 비교해야 정확해요.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
        {WASHED.map((w) => <Chip key={w.hours} label={w.label} selected={washed === w.hours} onPress={() => setWashed(w.hours)} />)}
      </View>
      <View style={{ height: space.xs }} />
      <Text variant="headline">최근 며칠, 해당하는 게 있나요?</Text>
      <Text variant="caption" color={color.text.secondary}>나중에 어떤 날 두피가 달랐는지 찾을 때 쓰여요.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
        {[...TAGS, NONE].map((t) => <Chip key={t} label={t} selected={tags.includes(t)} onPress={() => toggle(t)} />)}
      </View>
    </Screen>
  );
}
