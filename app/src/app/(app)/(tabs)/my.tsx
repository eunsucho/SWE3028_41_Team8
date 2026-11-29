import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { Character } from '@/components/Art';

import { Button, Screen, SectionGap, Text } from '@/components/ui';
import { backend } from '@/data';
import { requestReminderPermission, syncReminders } from '@/notifications/reminders';
import { useSession } from '@/state/session';
import { TYPE_NAME } from '@/domain/scalpDegree';
import type { ScalpType } from '@/domain/scalpType';
import { color, palette, radius, space } from '@/theme/tokens';

export default function My() {
  const { session, profile, refreshProfile } = useSession();
  const consent = profile?.consent;
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [scalpType, setScalpType] = useState<ScalpType | null>(null);

  useFocusEffect(
    useCallback(() => {
      backend.listObservations(20).then((l) => setScalpType(l.find((o) => o.result?.scalp_type)?.result?.scalp_type ?? null)).catch(() => {});
    }, []),
  );

  async function setPush(on: boolean) {
    if (on && !(await requestReminderPermission())) {
      setDone('휴대폰 설정에서 두피로그 알림을 허용해 주세요.');
      return;
    }
    await backend.updateProfile({ consent: { ...profile?.consent, push: on } });
    await refreshProfile();
    await syncReminders().catch(() => {});
  }

  async function wipe() {
    if (!confirm) return setConfirm(true);
    setBusy(true);
    try {
      await backend.deleteAllMyData();
      setDone('기록·사진·해보기를 모두 지웠어요.');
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
      <Text variant="title1">마이</Text>
      <View style={st.profile}>
        <Character type={latestType} size={64} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="headline" numberOfLines={1}>{profile?.nickname || session?.email || '두피로그 사용자'}</Text>
          <Text variant="caption" color={color.text.secondary}>
            {`${latestType ? TYPE_NAME[latestType] : '아직 기록 전'}`}
          </Text>
        </View>
      </View>

      <Text variant="caption" color={palette.violet} style={st.group}>내 두피</Text>
      <Row label="촬영 자리 다시 보기" onPress={() => router.push('/capture/guide')} />
      <Row label="전체 촬영 보기" onPress={() => router.push('/history')} />
      <Row label="겹쳐서 비교하기" onPress={() => router.push('/compare')} />
      <Row label="기록 요약 만들기" value="약사·의사에게 보여주기" onPress={() => router.push('/summary')} />
      <SectionGap />

      <Text variant="caption" color={palette.violet} style={st.group}>미용실 모드</Text>
      <Row label={profile?.salon_name ? '손님 찾기' : '미용실 모드 켜기'}
        value={profile?.salon_name ? [profile.salon_name, profile.designer_name && `${profile.designer_name} 디자이너`].filter(Boolean).join(' · ') : undefined}
        onPress={() => router.push(profile?.salon_name ? '/salon' : '/salon/settings')} />
      <SectionGap />

      {Platform.OS !== 'web' && (
        <>
          <Text variant="caption" color={palette.violet} style={st.group}>알림</Text>
          <View style={st.row}>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">해보기 촬영일 알림</Text>
              <Text variant="caption" color={color.text.secondary}>촬영하는 요일 저녁 8시</Text>
            </View>
            <Switch value={Boolean(consent?.push)} onValueChange={setPush} trackColor={{ true: palette.violet, false: color.bg.muted }} />
          </View>
          <SectionGap />
        </>
      )}

      <Text variant="caption" color={palette.violet} style={st.group}>안내</Text>
      <Text variant="caption" color={color.text.secondary}>
        두피로그는 의료기기가 아니에요. 가렵거나 아프거나, 머리카락이 갑자기 많이 빠지면 피부과에 가 보세요.
      </Text>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: color.border.default },
});
