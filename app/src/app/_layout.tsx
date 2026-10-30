import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button, Text } from '@/components/ui';
import { SessionProvider } from '@/state/session';
import { color, space } from '@/theme/tokens';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }} />
      </SessionProvider>
    </SafeAreaProvider>
  );
}

/** 화면에서 예상 못 한 오류가 나면 흰 화면 대신 이걸 보여준다 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: space.xl, gap: space.md, backgroundColor: color.bg.canvas }}>
      <Text variant="title1">{'잠깐 문제가\n생겼어요'}</Text>
      <Text color={color.text.secondary}>기록은 안전하게 저장돼 있어요. 다시 시도해 주세요.</Text>
      {__DEV__ && <Text variant="caption" color={color.text.tertiary}>{error.message}</Text>}
      <Button label="다시 시도" onPress={retry} />
    </View>
  );
}
