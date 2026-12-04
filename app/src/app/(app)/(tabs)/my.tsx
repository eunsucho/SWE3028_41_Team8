import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { DEVICE_MODEL } from '@/analysis';
import { Doppel } from '@/components/Doppel';
import { HAIR_OF } from '@/components/doppel/shapes';
import { Button, Chip, MedicalNote, Screen, SectionGap, Text } from '@/components/ui';
import { backend } from '@/data';
import { requestReminderPermission, syncReminders } from '@/notifications/reminders';
import { useSession } from '@/state/session';
import { CADENCE_LABEL, readReminderPrefs, reminderLabel, WEEKDAY_LABEL, type ReminderCadence, type ReminderPrefs } from '@/domain/experiment';
import { TYPE_NAME } from '@/domain/scalpDegree';
import type { ScalpType } from '@/domain/scalpType';
import { color, palette, radius, space } from '@/theme/tokens';

const HOURS = [7, 9, 12, 18, 20, 21, 22];

export default function My() {
  const { session, profile, refreshProfile } = useSession();
  const consent = profile?.consent;
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  // 발표·시험용 화면은 '마이' 제목을 길게 눌러야 보인다
  const [dev, setDev] = useState(false);
  const [scalpType, setScalpType] = useState<ScalpType | null>(null);

  useFocusEffect(
    useCallback(() => {
      backend.listObservations(20).then((l) => setScalpType(l.find((o) => o.result?.scalp_type)?.result?.scalp_type ?? null)).catch(() => {});
    }, []),
  );

  const prefs = readReminderPrefs(profile?.notification_prefs);
  const reminderOn = prefs.on && Boolean(consent?.push);

  async function savePrefs(next: ReminderPrefs) {
    await backend.updateProfile({ notification_prefs: next, consent: { ...profile?.consent, push: next.on || Boolean(consent?.push) } });
    await refreshProfile();
    await syncReminders().catch(() => {});
  }

  async function setPush(on: boolean) {
    if (on && !(await requestReminderPermission())) {
      setDone('휴대폰 설정에서 두피로그 알림을 허용해 주세요.');
      return;
    }
    await savePrefs({ ...prefs, on });
  }

  async function wipe() {
    if (!confirm) return setConfirm(true);
    setBusy(true);
    try {
      await backend.deleteAllMyData();
      setScalpType(null);
      setDone('기록과 사진을 모두 지웠어요.');
    } catch {
      setDone('지우지 못했어요. 인터넷 연결을 확인해 주세요.');
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }

  const latestType = scalpType;
  return (
    <Screen>
      <View style={{ height: space.md }} />
      <Text variant="title1" onLongPress={() => setDev((v) => !v)}>마이</Text>
      <View style={st.profile}>
        <Doppel width={64} blank={!latestType} expr="hello" hair={latestType ? HAIR_OF[latestType].style : null} colors={latestType ? HAIR_OF[latestType].colors : undefined} shadow={0} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="headline" numberOfLines={1}>{profile?.nickname || session?.email || '두피로그 사용자'}</Text>
          <Text variant="caption" color={color.text.secondary}>
            {`${latestType ? TYPE_NAME[latestType] : '아직 기록 전'}`}
          </Text>
        </View>
      </View>

      <Text variant="caption" color={palette.violet} style={st.group}>내 두피</Text>
      <Row label="전체 촬영 기록 보기" onPress={() => router.push('/records')} />
      <Row label="기록 요약 만들기" value="약사·의사에게 보여주기" onPress={() => router.push('/summary')} />
      <SectionGap />

      {dev && Platform.OS !== 'web' && (
        <>
          <Text variant="caption" color={palette.violet} style={st.group}>개발자</Text>
          <Row label="모델 성능 실험" value={DEVICE_MODEL === 'tflite' ? '분석: TFLite' : '분석: 가짜 모델'} onPress={() => router.push('/bench')} />
          <SectionGap />
        </>
      )}

      {Platform.OS !== 'web' && (
        <>
          <Text variant="caption" color={palette.violet} style={st.group}>알림</Text>
          <View style={st.row}>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">촬영 알림</Text>
              <Text variant="label">{reminderOn ? reminderLabel(prefs) : '꺼져 있어요'}</Text>
            </View>
            <Switch value={reminderOn} onValueChange={setPush} trackColor={{ true: palette.violet, false: color.bg.muted }} />
          </View>
          {reminderOn && (
            <View style={{ gap: space.sm }}>
              <Text variant="label">얼마나 자주 찍을까요?</Text>
              <View style={st.wrap}>
                {(Object.keys(CADENCE_LABEL) as ReminderCadence[]).map((c) => (
                  <Chip key={c} label={CADENCE_LABEL[c]} selected={prefs.cadence === c} onPress={() => savePrefs({ ...prefs, cadence: c })} />
                ))}
              </View>
              <Text variant="label">무슨 요일에 알려드릴까요?</Text>
              <View style={st.wrap}>
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <Chip key={d} label={WEEKDAY_LABEL[d]} selected={prefs.weekday === d} onPress={() => savePrefs({ ...prefs, weekday: d })} />
                ))}
              </View>
              <Text variant="label">몇 시에 알려드릴까요?</Text>
              <View style={st.wrap}>
                {HOURS.map((h) => (
                  <Chip key={h} label={`${h}시`} selected={prefs.hour === h} onPress={() => savePrefs({ ...prefs, hour: h })} />
                ))}
              </View>
              <Text variant="label">한 달에 두 번은 찍어야 월별 변화를 볼 수 있어요.</Text>
            </View>
          )}
          <SectionGap />
        </>
      )}

      <Text variant="caption" color={palette.violet} style={st.group}>안내</Text>
      <Text variant="caption" color={color.text.secondary}>
        {'가렵거나 아프거나, 머리카락이 갑자기 많이 빠지면\n피부과에 가 보세요.'}
      </Text>
      <MedicalNote />
      <Row label="로그아웃" onPress={() => backend.signOut()} />
      <SectionGap />

      <Text variant="caption" color={palette.violet} style={st.group}>내 데이터</Text>
      <Text variant="caption">
        언제든 전부 지울 수 있어요. 지운 기록은 되돌릴 수 없어요.
      </Text>
      <Button variant="ghost" loading={busy} onPress={wipe}
        label={confirm ? '한 번 더 누르면 모든 기록이 지워져요' : '기록·사진 모두 지우기'} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
      {done && <Text variant="caption">{done}</Text>}
    </Screen>
  );
}

function Row({ label, value, onPress }: { label: string; value?: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={st.row} accessibilityRole={onPress ? 'button' : undefined}>
      <Text variant="bodyStrong" style={{ flex: 1 }}>{label}</Text>
      {value ? <Text variant="caption" color={color.text.secondary}>{value}</Text> : null}
      {onPress ? <Text variant="headline" color={color.text.tertiary}>›</Text> : null}
    </Pressable>
  );
}


const st = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: palette.lavender, borderRadius: radius.lg, padding: space.md },
  group: { fontWeight: '600', marginBottom: -space.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: color.border.default },
});
