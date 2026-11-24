import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { useSession } from '@/state/session';
import { color, space } from '@/theme/tokens';

// 이 시간 안에 로그인이 안 되면 도는 화면 대신 안내를 보여 준다
const GIVE_UP_MS = 8_000;

/**
 * 카카오 로그인 뒤 돌아오는 주소 (dupilog://auth/callback, Expo Go는 exp://…/--/auth/callback).
 * 보통은 로그인 창(openAuthSessionAsync)이 주소를 받아 처리한다. 카카오톡 앱을 거쳐 브라우저가 앱을 열면 이 화면이 마무리한다.
 *
 * 안드로이드에서는 로그인 창이 이미 처리한 같은 주소로 이 화면도 열리는데, 이때 useURL()이 null이라
 * 아무것도 안 하고 계속 돌았다 (11/23 실기기 "로그인 무한 로딩"). 그래서
 *  - 로그인이 이미 됐으면 바로 홈으로
 *  - 주소가 있으면 그 주소로 마무리
 *  - 둘 다 아니면 몇 초 뒤 로그인 화면으로 돌아갈 버튼을 보여 준다
 */
export default function AuthCallback() {
  const url = Linking.useURL();
  const { session } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    if (session) router.replace('/');
  }, [session]);

  useEffect(() => {
    if (!url || !backend.completeOAuthRedirect) return;
    backend.completeOAuthRedirect(url)
      .then(() => router.replace('/'))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [url]);

  useEffect(() => {
    const t = setTimeout(() => setGaveUp(true), GIVE_UP_MS);
    return () => clearTimeout(t);
  }, []);

  if (error || gaveUp) {
    return (
      <Screen footer={<Button label="로그인 화면으로" onPress={() => router.replace('/login')} />}>
        <View style={{ height: space.xxxl }} />
        <Text variant="title1">로그인을 마치지 못했어요</Text>
        <Text color={color.text.secondary}>{error ?? '카카오 로그인 뒤 앱으로 돌아오지 못했어요. 다시 시도해 주세요.'}</Text>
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
