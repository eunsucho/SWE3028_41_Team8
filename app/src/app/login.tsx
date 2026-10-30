import { Redirect } from 'expo-router';
import { useState } from 'react';
import { TextInput, StyleSheet, View } from 'react-native';

import { Button, Notice, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { useSession } from '@/state/session';
import { color, radius, space, type } from '@/theme/tokens';

export default function Login() {
  const { session } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (session) return <Redirect href="/" />;

  const demo = backend.kind === 'demo';
  const valid = demo || (email.includes('@') && password.length >= 6);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'signIn') await backend.signIn(email || 'demo@dupilog.app', password);
      else await backend.signUp(email, password);
    } catch (e) {
      setError(e instanceof Error ? e.message : '로그인하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      footer={
        <>
          <Button label={mode === 'signIn' ? '로그인' : '가입하기'} onPress={submit} disabled={!valid} loading={busy} />
          <Button variant="ghost" label={mode === 'signIn' ? '처음이에요 · 이메일로 가입' : '이미 계정이 있어요'}
            onPress={() => setMode(mode === 'signIn' ? 'signUp' : 'signIn')} />
        </>
      }>
      <View style={{ height: space.xxxl }} />
      <Text variant="headline">두피로그</Text>
      <Text variant="title1">{'기록을 저장하려면\n로그인이 필요해요'}</Text>
      <Text color={color.text.secondary}>촬영한 사진과 결과는 내 계정에만 저장돼요.</Text>
      {demo && (
        <Notice>
          <Text variant="caption" color={color.text.secondary}>
            데모 모드예요. Supabase 연결 전이라 아무 이메일로 들어갈 수 있고, 앱을 끄면 기록이 사라져요.
          </Text>
        </Notice>
      )}
      <TextInput style={s.input} placeholderTextColor={color.text.tertiary} placeholder="name@example.com" autoCapitalize="none" keyboardType="email-address"
        value={email} onChangeText={setEmail} accessibilityLabel="이메일" />
      <TextInput style={s.input} placeholderTextColor={color.text.tertiary} placeholder="비밀번호 6자 이상" secureTextEntry value={password}
        onChangeText={setPassword} accessibilityLabel="비밀번호" />
      {error && <Text variant="caption" color={color.text.danger}>{error}</Text>}
      <Text variant="caption" color={color.text.tertiary}>카카오 로그인은 Supabase 설정 후 추가돼요.</Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  input: { ...type.body, height: 52, borderWidth: 1, borderColor: color.border.default, borderRadius: radius.md, paddingHorizontal: space.md, color: color.text.primary },
});
