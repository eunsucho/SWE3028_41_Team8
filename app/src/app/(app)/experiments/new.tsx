import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Illustration, ILLUS_OF } from '@/components/Art';
import { Icon } from '@/components/Icon';
import { Button, Chip, NavBar, Notice, Screen, Text } from '@/components/ui';
import { backend, type ChangeType, type Experiment } from '@/data';
import {
  addDays,
  CHANGE_TYPE_LABEL,
  CHANGE_TYPE_PLACEHOLDER,
  experimentProgress,
  formatSchedule,
  formatShortDate,
  toLocalDateString,
  WEEKDAY_LABEL,
} from '@/domain/experiment';
import { requestReminderPermission, syncReminders } from '@/notifications/reminders';
import { useSession } from '@/state/session';
import { color, palette, radius, space, type } from '@/theme/tokens';

const TYPES: ChangeType[] = ['shampoo', 'add_product', 'habit', 'custom'];
const WEEKS = [2, 4, 6] as const;
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
// Figma E3: 습관 해보기는 무엇을 어떻게 하는지 먼저 보여준다
const HABIT_STEPS = [
  { t: '저녁에 감기', d: '하루 동안 쌓인 기름과 먼지를 자기 전에 씻어내요.' },
  { t: '두피까지 바로 말리기', d: '젖은 채로 자면 두피가 축축해져요. 찬바람으로 뿌리부터 말려요.' },
  { t: '다른 건 그대로', d: '샴푸·제품은 바꾸지 않아야 습관 효과만 볼 수 있어요.' },
];

export default function NewExperiment() {
  // 해보기 단계 카드에서 들어오면 종류를 미리 골라 둔다 (?type=habit|shampoo)
  const params = useLocalSearchParams<{ type?: string; title?: string }>();
  const [changeType, setChangeType] = useState<ChangeType>(TYPES.includes(params.type as ChangeType) ? (params.type as ChangeType) : 'shampoo');
  // 첫 체험 궁합 화면에서 오면 지금 쓰는 샴푸 이름을 미리 채운다 (?title=)
  const [title, setTitle] = useState(params.title ?? '');
  const [weeks, setWeeks] = useState<number>(4);
  const [days, setDays] = useState<number[]>([1, 4]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState<Experiment | null>(null);
  const { profile, refreshProfile } = useSession();
  const canNotify = Platform.OS !== 'web';
  const [remind, setRemind] = useState(canNotify);

  useEffect(() => {
    backend.listExperiments().then((list) => setRunning(list.find((e) => e.status === 'running') ?? null)).catch(() => {});
  }, []);

  const start = new Date();
  const end = addDays(start, weeks * 7 - 1);
  const sessions = experimentProgress(
    { start_at: toLocalDateString(start), end_at: toLocalDateString(end), schedule_days: days }, end,
  ).plannedSessions;
  const valid = title.trim().length > 0 && days.length > 0 && !running;

  function toggleDay(d: number) {
    setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d]);
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const exp = await backend.createExperiment({
        title: title.trim(),
        change_type: changeType,
        product_name: changeType === 'shampoo' || changeType === 'add_product' ? title.trim() : null,
        start_at: toLocalDateString(start),
        end_at: toLocalDateString(end),
        schedule_days: days,
      });
      backend.track('experiment_start', { weeks, days: days.length, type: changeType, remind });
      if (remind && (await requestReminderPermission())) {
        if (!profile?.consent?.push) {
          await backend.updateProfile({ consent: { ...profile?.consent, push: true } });
          await refreshProfile();
        }
      }
      await syncReminders().catch(() => {});
      // 기준 사진을 따로 찍지 않는다: 시작 전 일주일 안 기록이나 기간 첫 기록이 기준 (ADR 0011)
      router.replace(`/experiments/${exp.id}`);
    } catch {
      setError('해보기를 만들지 못했어요. 다시 시도해 주세요.');
      setBusy(false);
    }
  }

  return (
    <Screen
      header={<NavBar title="새로 해보기" leading="close" onLeading={() => router.back()} />}
      footer={
        <>
          {error && <Text variant="caption" color={color.text.danger}>{error}</Text>}
          <Button label="시작하기" onPress={submit} disabled={!valid} loading={busy} />
        </>
      }>
      {running && (
        <Notice tone="warn">
          <Text variant="caption" color={color.text.secondary}>
            {`'${running.product_name || running.title}'을(를) 해보는 중이에요. 한 번에 하나만 바꿔야 비교할 수 있어요. 끝내고 새로 시작해 주세요.`}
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
        placeholder={CHANGE_TYPE_PLACEHOLDER[changeType]} placeholderTextColor={color.text.tertiary} accessibilityLabel="바꾼 것 이름" />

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

      <View style={{ height: space.xs }} />
      <Text variant="title2">얼마 동안 볼까요?</Text>
      <Text variant="caption" color={color.text.secondary}>두피 각질이 바뀌는 주기를 생각하면 4주를 권해요.</Text>
      <View style={s.wrap}>
        {WEEKS.map((w) => <Chip key={w} label={`${w}주`} selected={weeks === w} onPress={() => setWeeks(w)} />)}
      </View>

      <View style={{ height: space.xs }} />
      <Text variant="title2">무슨 요일에 찍을까요?</Text>
      <Text variant="caption" color={color.text.secondary}>주 2번이면 충분해요. 머리 감는 리듬이 비슷한 요일이 좋아요.</Text>
      <View style={s.wrap}>
        {WEEK_ORDER.map((d) => <Chip key={d} label={WEEKDAY_LABEL[d]} selected={days.includes(d)} onPress={() => toggleDay(d)} />)}
      </View>

      {canNotify && (
        <Pressable onPress={() => setRemind(!remind)} accessibilityRole="checkbox" accessibilityState={{ checked: remind }}
          style={s.toggle}>
          <View style={[s.box, remind && { backgroundColor: color.bg.inverse, borderColor: color.bg.inverse }]}>
            {remind && <Icon name="check" size={14} color={color.text.inverse} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="label">촬영하는 날 저녁 8시에 알려 주세요</Text>
            <Text variant="caption" color={color.text.secondary}>해보기가 끝나면 알림도 멈춰요</Text>
          </View>
        </Pressable>
      )}

      {days.length > 0 && (
        <Notice>
          <Text variant="caption" color={color.text.secondary}>
            {`${formatShortDate(start)}부터 ${formatShortDate(end)}까지, 매주 ${formatSchedule(days)}에 찍어요 (총 ${sessions}번). 이 기간에 찍은 기록은 모두 이 해보기에 들어가고, 시작 전 일주일 안의 기록과 비교해요.`}
          </Text>
        </Notice>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  steps: { backgroundColor: palette.yellowSubtle, borderRadius: radius.lg, padding: space.md, gap: space.sm },
  num: { width: 24, height: 24, borderRadius: 12, backgroundColor: palette.ink, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderRadius: radius.md, backgroundColor: color.bg.subtle },
  box: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: color.border.default },
  input: { ...type.body, height: 52, borderWidth: 1, borderColor: color.border.default, borderRadius: radius.md, paddingHorizontal: space.md, color: color.text.primary },
});
