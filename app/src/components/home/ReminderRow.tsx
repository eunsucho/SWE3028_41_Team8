import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/ui';
import { backend } from '@/data';
import { readReminderPrefs } from '@/domain/experiment';
import { requestReminderPermission, syncReminders } from '@/notifications/reminders';
import { useSession } from '@/state/session';
import { soft } from '@/theme/tokens';

/** 다음 촬영 알림 켜기 (Figma 26번 16). 이미 켰거나 알림을 못 쓰는 웹이면 안 나온다. 주기·시간은 마이에서 바꾼다 */
export function ReminderRow() {
  const { profile, refreshProfile } = useSession();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const prefs = readReminderPrefs(profile?.notification_prefs);
  if (Platform.OS === 'web' || (prefs.on && profile?.consent?.push)) return null;

  async function turnOn() {
    if (busy) return;
    setBusy(true);
    try {
      if (!(await requestReminderPermission())) return setNote('휴대폰 설정에서 두피로그 알림을 허용해 주세요.');
      await backend.updateProfile({ notification_prefs: { ...prefs, on: true, cadence: 'monthly' }, consent: { ...profile?.consent, push: true } });
      await refreshProfile();
      await syncReminders();
    } catch {
      setNote('켜지 못했어요. 다시 눌러 주세요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pressable onPress={turnOn} accessibilityRole="button" style={s.card}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" style={{ fontSize: 16 }}>다음 촬영 알림 받기</Text>
        <Text variant="caption" color={soft.sub}>{note ?? '한 달 뒤 같은 자리를 찍어요'}</Text>
      </View>
      <Icon name="chevron-right" size={18} color="#B4B0BF" />
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 74, borderRadius: 26, paddingHorizontal: 22, paddingVertical: 12, backgroundColor: '#FFFFFF', boxShadow: soft.shadow },
});
