import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Illustration, ILLUS_OF } from '@/components/Art';
import { Button, Chip, NavBar, Notice, Screen, Text } from '@/components/ui';
import { backend, type ChangeType, type Experiment } from '@/data';
import { CHANGE_TYPE_LABEL, CHANGE_TYPE_PLACEHOLDER, OPEN_END, toLocalDateString } from '@/domain/experiment';
import { color, palette, radius, space, type } from '@/theme/tokens';

const TYPES: ChangeType[] = ['shampoo', 'add_product', 'habit', 'custom'];
// 습관을 고르면 무엇을 어떻게 하는지 먼저 보여준다 (Figma E3)
const HABIT_STEPS = [
  { t: '저녁에 감기', d: '하루 동안 쌓인 기름과 먼지를 자기 전에 씻어내요.' },
  { t: '두피까지 바로 말리기', d: '젖은 채로 자면 두피가 축축해지기 때문에 찬바람으로 뿌리부터 말려주세요.' },
];

/**
 * 바꾼 것 알려주기 (11/29: '실험'이 아니라 지금 쓰는 제품·습관을 표시만 한다).
 * 기간·촬영 요일을 정하지 않는다. 쓰는 중인 게 있으면 그건 오늘까지로 정리하고 새 것으로 바꾼다.
 */
export default function NewExperiment() {
  // 단계 카드에서 들어오면 종류를 미리 골라 둔다 (?type=habit|shampoo)
  const params = useLocalSearchParams<{ type?: string; title?: string }>();
  const [changeType, setChangeType] = useState<ChangeType>(TYPES.includes(params.type as ChangeType) ? (params.type as ChangeType) : 'shampoo');
  // 첫 체험 궁합 화면에서 오면 지금 쓰는 샴푸 이름을 미리 채운다 (?title=)
  const [title, setTitle] = useState(params.title ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState<Experiment | null>(null);

  useEffect(() => {
    backend.listExperiments().then((list) => setRunning(list.find((e) => e.status === 'running') ?? null)).catch(() => {});
  }, []);

  const today = toLocalDateString(new Date());
  const valid = title.trim().length > 0;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      // 쓰는 중인 게 있으면 오늘까지로 정리하고 새 것으로 바꾼다
      if (running) await backend.setExperimentStatus(running.id, 'finished', today);
      const exp = await backend.createExperiment({
        title: title.trim(),
        change_type: changeType,
        product_name: changeType === 'shampoo' || changeType === 'add_product' ? title.trim() : null,
        start_at: today,
        end_at: OPEN_END,
        schedule_days: [],
      });
      backend.track('experiment_start', { type: changeType, switched: Boolean(running) });
      // 기준 사진을 따로 찍지 않는다: 시작 전 일주일 안 기록이나 기간 첫 기록이 기준 (ADR 0011)
      router.replace(`/experiments/${exp.id}`);
    } catch {
      setError('만들지 못했어요. 다시 시도해 주세요.');
      setBusy(false);
    }
  }

  return (
    <Screen
      header={<NavBar title="바꾼 것 알려주기" leading="close" onLeading={() => router.back()} />}
      footer={
        <>
          {error && <Text variant="caption" color={color.text.danger}>{error}</Text>}
          <Button label="기록 시작하기" onPress={submit} disabled={!valid} loading={busy} />
        </>
      }>
      {running && (
        <Notice tone="warn">
          <Text variant="label">
            {`지금 '${running.product_name || running.title}'를 쓰는 중이에요. 새로 알려주면 오늘부터 바뀌어요.`}
          </Text>
        </Notice>
      )}

      <View style={{ alignItems: 'center', backgroundColor: palette.lavender, borderRadius: radius.xl, paddingVertical: space.sm }}>
        <Illustration name={ILLUS_OF[changeType]} size={150} />
      </View>
      <Text variant="title2">무엇을 바꿨나요?</Text>
      <View style={s.wrap}>
        {TYPES.map((t) => <Chip key={t} label={CHANGE_TYPE_LABEL[t]} selected={changeType === t} onPress={() => setChangeType(t)} />)}
      </View>
      <TextInput style={s.input} value={title} onChangeText={setTitle} maxLength={40}
        placeholder={CHANGE_TYPE_PLACEHOLDER[changeType]} placeholderTextColor={color.text.tertiary} accessibilityLabel="무엇을 바꿨나요?" />

      {changeType === 'habit' && (
        <View style={s.steps}>
          {HABIT_STEPS.map((h, i) => (
            <View key={h.t} style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={s.num}><Text variant="label" color="#fff" style={{ fontWeight: '700' }}>{String(i + 1)}</Text></View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{h.t}</Text>
                <Text variant="caption" color={color.text.secondary}>{h.d}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      <Text variant="label">찍을 때마다 바꾸기 전과 비교해서 알려드릴게요.</Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  steps: { backgroundColor: palette.yellowSubtle, borderRadius: radius.lg, padding: space.md, gap: space.sm },
  num: { width: 24, height: 24, borderRadius: 12, backgroundColor: palette.ink, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  input: { ...type.body, height: 52, borderWidth: 1, borderColor: color.border.default, borderRadius: radius.md, paddingHorizontal: space.md, color: color.text.primary },
});
