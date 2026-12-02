import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Doppel } from '@/components/Doppel';
import { Button, Text } from '@/components/ui';
import { backend } from '@/data';
import { useSession } from '@/state/session';
import { color, fonts, palette, space } from '@/theme/tokens';

const MAX = 10;
const BALD = ['#C9C4D6', '#C9C4D6', '#C9C4D6'] as const;

/** 온보딩 1: 닉네임 (12/3). 동의 바로 다음. 이름을 치기 시작하면 아래에서 회색 두플갱어가 고개를 내민다 */
export default function NameScreen() {
  const { profile, refreshProfile } = useSession();
  const [name, setName] = useState(profile?.nickname ?? '');
  const [busy, setBusy] = useState(false);
  const trimmed = name.trim();
  const typed = trimmed.length > 0;
  // 이름을 치기 시작하면 쏙 올라오고, 다 지우면 다시 내려간다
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
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.body}>
          <Text variant="title1">{'뭐라고\n불러 드릴까요?'}</Text>
          <TextInput value={name} onChangeText={(v) => setName(v.slice(0, MAX))} autoFocus placeholder="닉네임"
            placeholderTextColor={color.text.tertiary} style={s.input} returnKeyType="done"
            onSubmitEditing={() => trimmed && next()} accessibilityLabel="닉네임" maxLength={MAX} />
          <View style={s.peek} pointerEvents="none">
            <Animated.View style={{ transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [150, 0] }) }] }}>
              <Doppel size={200} colors={BALD} gray tuft={0} expr={typed ? 'open' : 'calm'} />
            </Animated.View>
          </View>
        </View>
        <View style={s.footer}>
          <Button label="다음" onPress={next} disabled={!trimmed} loading={busy} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.lavender },
  body: { flex: 1, paddingHorizontal: space.xl, paddingTop: space.xxl, gap: space.lg },
  input: {
    fontFamily: fonts.round, fontSize: 40, color: palette.ink, paddingVertical: space.sm,
    borderBottomWidth: 2, borderBottomColor: palette.violetPale,
  },
  peek: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  footer: { paddingHorizontal: space.xl, paddingBottom: space.sm, paddingTop: space.sm },
});
