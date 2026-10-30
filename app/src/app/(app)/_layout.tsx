import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { hasRequiredConsent, useSession } from '@/state/session';
import { color } from '@/theme/tokens';

/** 로그인과 필수 동의를 마쳐야 들어올 수 있는 영역 */
export default function AppLayout() {
  const { loading, session, profile } = useSession();
  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: color.bg.canvas }}>
        <ActivityIndicator color={color.text.accent} />
      </View>
    );
  }
  if (!session) return <Redirect href="/login" />;
  if (!hasRequiredConsent(profile)) return <Redirect href="/consent" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
