import { BagelFatOne_400Regular } from '@expo-google-fonts/bagel-fat-one';
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit';
import { useFonts } from 'expo-font';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button, Text } from '@/components/ui';
import { SessionProvider } from '@/state/session';
import { color, space } from '@/theme/tokens';

export default function RootLayout() {
  // 포인트 글꼴 두 개. 불러오는 동안(아주 짧게)은 빈 화면, 실패해도 시스템 글꼴로 계속
  const [loaded, error] = useFonts({ BagelFatOne_400Regular, Outfit_600SemiBold });
  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: color.bg.canvas }} />;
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
      <Text>기록은 안전하게 저장돼 있으니 다시 시도해 주세요.</Text>
      {__DEV__ && <Text variant="caption" color={color.text.tertiary}>{error.message}</Text>}
      <Button label="다시 시도" onPress={retry} />
    </View>
  );
}
