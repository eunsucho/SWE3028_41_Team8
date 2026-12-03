import AsyncStorage from '@react-native-async-storage/async-storage';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Doppel } from '@/components/Doppel';
import { HelloCrowd, HelloLine } from '@/components/onboarding/Hello';
import { GUTTER, Room, Stage, TextButton, Title, TopBar, useStageWidth } from '@/components/onboarding/kit';
import { INTRO_SEEN_KEY } from '@/state/intro';
import { Button, Text } from '@/components/ui';
import { backend } from '@/data';
import { useSession } from '@/state/session';
import { color, fonts, palette, radius, soft, space, type } from '@/theme/tokens';

// Supabase 인증 오류는 영어로 온다 → 자주 나오는 것만 한국어로
function authErrorMessage(e: unknown): string {
  const m = e instanceof Error ? e.message.toLowerCase() : '';
  if (m.includes('invalid login credentials')) return '이메일이나 비밀번호가 맞지 않아요.';
  if (m.includes('email not confirmed')) return '메일함의 인증 링크를 먼저 눌러 주세요.';
  if (m.includes('already registered')) return '이미 가입된 이메일이에요. 로그인해 주세요.';
  if (m.includes('rate limit') || m.includes('too many')) return '요청이 많아요. 잠시 후 다시 시도해 주세요.';
  if (m.includes('password')) return '비밀번호는 6자 이상이어야 해요.';
  return '로그인하지 못했어요. 인터넷 연결을 확인해 주세요.';
}

// 카카오 로그인은 기본으로 켜져 있다. 끄려면 EXPO_PUBLIC_KAKAO=0 (docs/setup.md)
const KAKAO_ENABLED = process.env.EXPO_PUBLIC_KAKAO !== '0';
const SHOW_INTRO = false;

/** dupilog 글씨 로고. i의 점만 보라 */
function Logo() {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="dupilog" style={{ flexDirection: 'row' }}>
      <Text style={s.logo}>dup</Text>
      {/* 점을 글자 ı의 칸 안에서 가운데 맞춘다. 기기마다 글자 너비가 조금 달라도 어긋나지 않게 */}
      <View style={{ alignItems: 'center' }}>
        <Text style={s.logo}>ı</Text>
        <View pointerEvents="none" style={s.logoDot} />
      </View>
      <Text style={s.logo}>log</Text>
    </View>
  );
}

export default function Login() {
  const { session } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [kakaoBusy, setKakaoBusy] = useState(false);
  const [showEmail, setShowEmail] = useState(!KAKAO_ENABLED);
  const width = useStageWidth();
  // 처음 켠 사람은 안내 3장부터
  useEffect(() => {
    if (session) return;
    // 안내 3장은 잠시 끔 (11/30 피드백: 다시 설계 중). 켜려면 아래 줄을 살린다
    if (SHOW_INTRO) AsyncStorage.getItem(INTRO_SEEN_KEY).then((v) => { if (!v) router.replace('/intro'); }).catch(() => {});
  }, [session]);
  if (session) return <Redirect href="/" />;

  const valid = email.includes('@') && password.length >= 6;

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
        await backend.signIn(email, password);
        backend.track('login');
      }
      else if ((await backend.signUp(email, password)) === 'confirm_email') {
        setInfo(`${email}로 인증 메일을 보냈어요. 링크를 누른 뒤 로그인해 주세요.`);
        setMode('signIn');
      }
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  // 첫 화면 (12/4): 유형마다 머리색이 다른 두플갱어 다섯 마리 + dupilog 로고 + 바뀌는 한 줄
  if (!showEmail) {
    return (
      <Stage scroll={false} footer={
        <>
          {error && <Text variant="caption" color={color.text.danger} style={{ textAlign: 'center' }}>{error}</Text>}
          {KAKAO_ENABLED && backend.signInWithKakao && (
            <Pressable onPress={kakao} disabled={kakaoBusy} accessibilityRole="button" style={s.kakao}>
              {kakaoBusy ? <ActivityIndicator color="#191919" /> : <Text variant="bodyStrong" color="#191919" style={{ fontWeight: '700' }}>카카오로 시작하기</Text>}
            </Pressable>
          )}
          <Button label="이메일로 시작하기" style={{ marginTop: 6 }} onPress={() => setShowEmail(true)} />
        </>
      }>
        <View style={s.center}>
          <View style={{ marginTop: 60 }}><HelloCrowd width={width} /></View>
          <View style={{ alignItems: 'center', marginTop: space.xl, gap: 4 }}>
            <Logo />
            <HelloLine />
          </View>
        </View>
      </Stage>
    );
  }

  return (
    <Stage top={<TopBar onBack={KAKAO_ENABLED ? () => { setShowEmail(false); setError(null); } : null} />} footer={
      <>
        <Button label={mode === 'signIn' ? '로그인' : '가입하기'} onPress={submit} disabled={!valid} loading={busy} />
        <TextButton label={mode === 'signIn' ? '이메일로 가입하기' : '이미 계정이 있어요'} onPress={() => setMode(mode === 'signIn' ? 'signUp' : 'signIn')} />
      </>
    }>
      <Title sub="사진과 결과는 내 계정에만 저장돼요.">{mode === 'signIn' ? '이메일로 로그인' : '이메일로 가입'}</Title>
      <View style={{ paddingHorizontal: GUTTER, gap: space.sm }}>
        <Room height={170} floor={44} char={<Doppel width={150} blank expr={password ? 'calm' : 'hello'} shadow={0.36} />} />
        <TextInput style={s.input} placeholderTextColor={color.text.tertiary} placeholder="name@example.com" autoCapitalize="none" keyboardType="email-address"
          value={email} onChangeText={setEmail} accessibilityLabel="이메일" />
        <TextInput style={s.input} placeholderTextColor={color.text.tertiary} placeholder="비밀번호 6자 이상" secureTextEntry value={password}
          onChangeText={setPassword} accessibilityLabel="비밀번호" />
        {error && <Text variant="caption" color={color.text.danger}>{error}</Text>}
        {info && <Text variant="caption" color={color.text.accent}>{info}</Text>}
      </View>
    </Stage>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  logo: { fontFamily: fonts.logo, fontSize: 52, lineHeight: 60, letterSpacing: -1, color: palette.ink },
  logoDot: { position: 'absolute', alignSelf: 'center', width: 10, height: 10, borderRadius: 5, backgroundColor: palette.violet, top: 10, transform: [{ translateX: 0.5 }] },
  // 카카오 로그인 버튼 가이드 색 (브랜드 규정)
  kakao: { height: 54, borderRadius: radius.full, backgroundColor: '#FEE500', alignItems: 'center', justifyContent: 'center' },
  input: { ...type.body, height: 52, backgroundColor: '#FFFFFF', borderRadius: radius.md, boxShadow: soft.shadow, paddingHorizontal: space.md, color: color.text.primary },
});
