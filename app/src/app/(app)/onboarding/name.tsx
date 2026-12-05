import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';

import { Doppel } from '@/components/Doppel';
import { Room, Stage, Title, TopBar } from '@/components/onboarding/kit';
import { Button } from '@/components/ui';
import { backend } from '@/data';
import { useSession } from '@/state/session';
import { palette, soft } from '@/theme/tokens';

const MAX = 10;

/** 온보딩: 두플갱어 이름 짓기 (12/4). 카드 위에 적으면 아래에서 두플갱어가 올라온다. 이름은 프로필의 nickname 칸에 저장한다 */
export default function NameScreen() {
  const { profile, refreshProfile } = useSession();
  const [name, setName] = useState(profile?.nickname ?? '');
  const [busy, setBusy] = useState(false);
  const trimmed = name.trim();
  const typed = trimmed.length > 0;
  const [rise] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(rise, { toValue: typed ? 1 : 0, friction: 6, tension: 60, useNativeDriver: true }).start();
  }, [typed, rise]);

  async function next() {
    setBusy(true);
    try {
      await backend.updateProfile({ nickname: trimmed });
      await refreshProfile();
    } catch {
      // 저장이 안 돼도 흐름은 이어간다 (다음 화면은 입력한 이름으로)
    }
    setBusy(false);
    router.replace({ pathname: '/onboarding/born', params: { name: trimmed } });
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: soft.page }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stage top={<TopBar step={0} />} footer={<Button label="다음" onPress={next} disabled={!trimmed} loading={busy} />}>
        <Title>두플갱어 이름을 지어 주세요</Title>
        <View style={s.card}>
          <Room height={240} floor={54} radius={32} char={
            <Animated.View style={{ transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [70, 0] }) }] }}>
              <Doppel width={154} blank expr={typed ? 'hello' : 'up'} shadow={0.36} />
            </Animated.View>
          }>
            <TextInput value={name} onChangeText={(v) => setName(v.slice(0, MAX))} autoFocus placeholder="이름"
              placeholderTextColor="rgba(23,21,28,0.35)" style={s.input} returnKeyType="done" selectionColor={soft.violet}
              onSubmitEditing={() => trimmed && next()} accessibilityLabel="두플갱어 이름" maxLength={MAX} />
          </Room>
        </View>
      </Stage>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  card: { alignSelf: 'center', width: 230, borderRadius: 32, boxShadow: soft.deepShadow },
  input: { position: 'absolute', left: 12, right: 12, top: 22, height: 52, fontSize: 30, fontWeight: '800', letterSpacing: -1, textAlign: 'center', color: palette.ink, padding: 0, outlineWidth: 0, outlineStyle: 'solid' },
});
