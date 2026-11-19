import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { color, space } from '@/theme/tokens';

/**
 * 카카오 로그인 뒤 돌아오는 주소 (dupilog://auth/callback, Expo Go는 exp://…/--/auth/callback).
 * 보통은 로그인 창이 주소를 직접 받아 처리하지만, 카카오톡 앱을 거쳐 사파리가 앱을 열면 이 화면으로 들어온다.
 */
export default function AuthCallback() {
  const url = Linking.useURL();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!url || !backend.completeOAuthRedirect) return;
    backend.completeOAuthRedirect(url)
      .then(() => router.replace('/'))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [url]);

  if (error) {
    return (
      <Screen footer={<Button label="로그인 화면으로" onPress={() => router.replace('/login')} />}>
        <View style={{ height: space.xxxl }} />
        <Text variant="title1">로그인을 마치지 못했어요</Text>
        <Text color={color.text.secondary}>{error}</Text>
      </Screen>
    );
  }
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, backgroundColor: color.bg.canvas }}>
      <ActivityIndicator color={color.text.accent} />
      <Text color={color.text.secondary}>로그인하는 중이에요</Text>
    </View>
  );
}
