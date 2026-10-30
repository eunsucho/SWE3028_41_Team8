import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button, Notice, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { useSession } from '@/state/session';
import { color, radius, space, type } from '@/theme/tokens';

// Supabase 인증 오류는 영어로 온다 → 자주 나오는 것만 한국어로
function authErrorMessage(e: unknown): string {
  const m = e instanceof Error ? e.message.toLowerCase() : '';
  if (m.includes('invalid login credentials')) return '이메일이나 비밀번호가 맞지 않아요.';
  if (m.includes('email not confirmed')) return '메일함의 인증 링크를 먼저 눌러 주세요.';
  if (m.includes('already registered')) return '이미 가입된 이메일이에요. 로그인해 주세요.';
  if (m.includes('rate limit') || m.includes('too many')) return '요청이 많아요. 잠시 후 다시 시도해 주세요.';
  if (m.includes('password')) return '비밀번호는 6자 이상이어야 해요.';
  return '로그인하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.';
}

// 카카오 로그인은 Supabase에 카카오 키를 넣은 뒤 EXPO_PUBLIC_KAKAO=1로 켠다 (docs/setup.md)
const KAKAO_ENABLED = process.env.EXPO_PUBLIC_KAKAO === '1';

export default function Login() {
  const { session } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [kakaoBusy, setKakaoBusy] = useState(false);

  if (session) return <Redirect href="/" />;

  const demo = backend.kind === 'demo';
  const valid = demo || (email.includes('@') && password.length >= 6);

  async function kakao() {
    setKakaoBusy(true);
    setError(null);
    try {
      if (await backend.signInWithKakao?.()) backend.track('login', { via: 'kakao' });
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setKakaoBusy(false);
    }
  }

  async function submit() {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === 'signIn') {
        await backend.signIn(email || 'demo@dupilog.app', password);
        backend.track('login');
      }
      else if ((await backend.signUp(email, password)) === 'confirm_email') {
        setInfo(`${email}로 인증 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.`);
        setMode('signIn');
      }
    } catch (e) {
      setError(authErrorMessage(e));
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
            시연용 데모예요. 아무 이메일로 들어갈 수 있고, 결과는 가짜 값이에요. 새로고침하거나 앱을 끄면 기록이 사라져요.
          </Text>
        </Notice>
      )}
      <TextInput style={s.input} placeholderTextColor={color.text.tertiary} placeholder="name@example.com" autoCapitalize="none" keyboardType="email-address"
        value={email} onChangeText={setEmail} accessibilityLabel="이메일" />
      <TextInput style={s.input} placeholderTextColor={color.text.tertiary} placeholder="비밀번호 6자 이상" secureTextEntry value={password}
        onChangeText={setPassword} accessibilityLabel="비밀번호" />
      {error && <Text variant="caption" color={color.text.danger}>{error}</Text>}
      {info && <Text variant="caption" color={color.text.accent}>{info}</Text>}
      {KAKAO_ENABLED && backend.signInWithKakao && (
        <Pressable onPress={kakao} disabled={kakaoBusy} accessibilityRole="button" style={s.kakao}>
          {kakaoBusy ? <ActivityIndicator color="#191919" /> : <Text variant="bodyStrong" color="#191919" style={{ fontWeight: '700' }}>카카오로 시작하기</Text>}
        </Pressable>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  // 카카오 로그인 버튼 가이드 색 (브랜드 규정)
  kakao: { height: 52, borderRadius: radius.md, backgroundColor: '#FEE500', alignItems: 'center', justifyContent: 'center' },
  input: { ...type.body, height: 52, borderWidth: 1, borderColor: color.border.default, borderRadius: radius.md, paddingHorizontal: space.md, color: color.text.primary },
});
