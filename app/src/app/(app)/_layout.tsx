import * as Notifications from 'expo-notifications';
import { Redirect, Stack } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';

import { loadCatalog } from '@/data/catalogLoader';
import { openCapture } from '@/capture/openCapture';
import { RetryScreen } from '@/components/RetryScreen';
import { isShootReminder, syncReminders } from '@/notifications/reminders';
import { hasRequiredConsent, useSession } from '@/state/session';
import { color } from '@/theme/tokens';

/** 로그인과 필수 동의를 마쳐야 들어올 수 있는 영역 */
export default function AppLayout() {
  const { loading, session, profile, profileFailed, refreshProfile } = useSession();
  const ready = !loading && Boolean(session) && hasRequiredConsent(profile);

  // 성분·제품·유형별 추천을 Supabase에서 (실패하면 앱 예비본)
  useEffect(() => {
    if (ready) loadCatalog().catch(() => {});
  }, [ready]);

  // 들어올 때마다 촬영 알림을 지금 설정에 맞춘다
  useEffect(() => {
    if (ready) syncReminders().catch(() => {});
  }, [ready]);

  // 촬영 알림을 누르면 바로 촬영으로
  useEffect(() => {
    if (!ready || Platform.OS === 'web') return;
    const open = (r: Notifications.NotificationResponse | null) => {
      if (isShootReminder(r)) openCapture();
    };
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [ready]);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: color.bg.canvas }}>
        <ActivityIndicator color={color.text.accent} />
      </View>
    );
  }
  if (!session) return <Redirect href="/login" />;
  if (!profile && profileFailed) return <RetryScreen onRetry={refreshProfile} />;
  if (!hasRequiredConsent(profile)) return <Redirect href="/consent" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
