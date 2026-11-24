import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Character } from '@/components/Art';
import { CharacterStage, ORIGINAL_TUFTS } from '@/components/SpotCharacter';
import { Button, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { useSession } from '@/state/session';
import { color, palette, radius, space, type } from '@/theme/tokens';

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

// 카카오 로그인은 기본으로 켜져 있다. 끄려면 EXPO_PUBLIC_KAKAO=0 (docs/setup.md)
const KAKAO_ENABLED = process.env.EXPO_PUBLIC_KAKAO !== '0';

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
  // 첫 화면: 머리카락 세 가닥이 하나씩 자라난다
  const [hair, setHair] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setHair((h) => (h >= 3 ? h : h + 1)), 450);
    return () => clearInterval(t);
  }, []);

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
        setInfo(`${email}로 인증 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.`);
        setMode('signIn');
      }
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  // 첫 화면 (카카오): 큰 캐릭터가 아래에서 올라온 구도, 버튼은 몸통 위
  if (!showEmail) {
    return (
      <SafeAreaView style={s.stage} edges={['top', 'bottom']}>
        <View style={s.stageHead}>
          <Text variant="title1" style={{ textAlign: 'center' }}>{'샴푸를 바꾼 효과,\n내 두피로 확인'}</Text>
        </View>
        <CharacterStage filled={hair} total={3} colors={ORIGINAL_TUFTS} flex={1.3} scale={1.35} maxSize={560}>
          <View style={s.onBody}>
            {KAKAO_ENABLED && backend.signInWithKakao && (
              <Pressable onPress={kakao} disabled={kakaoBusy} accessibilityRole="button" style={s.kakao}>
                {kakaoBusy ? <ActivityIndicator color="#191919" /> : <Text variant="bodyStrong" color="#191919" style={{ fontWeight: '700' }}>카카오로 시작하기</Text>}
              </Pressable>
            )}
            <Pressable onPress={() => setShowEmail(true)} accessibilityRole="button" style={s.emailOnBody}>
              <Text variant="bodyStrong" color={palette.ink} style={{ fontWeight: '700' }}>이메일로 시작하기</Text>
            </Pressable>
            {error && <Text variant="caption" color={palette.pink} style={{ textAlign: 'center' }}>{error}</Text>}
            <Text variant="micro" color="rgba(255,255,255,0.55)" style={{ textAlign: 'center' }}>두피로그는 의료 진단이 아니에요. 사진으로 살펴본 참고 기록이에요.</Text>
          </View>
        </CharacterStage>
      </SafeAreaView>
    );
  }

  return (
    <Screen
      footer={showEmail ? (
        <>
          <Button label={mode === 'signIn' ? '로그인' : '가입하기'} onPress={submit} disabled={!valid} loading={busy} />
          <Button variant="ghost" label={mode === 'signIn' ? '처음이에요 · 이메일로 가입' : '이미 계정이 있어요'}
            onPress={() => setMode(mode === 'signIn' ? 'signUp' : 'signIn')} />
        </>
      ) : (
        <>
          {KAKAO_ENABLED && backend.signInWithKakao && (
            <Pressable onPress={kakao} disabled={kakaoBusy} accessibilityRole="button" style={s.kakao}>
              {kakaoBusy ? <ActivityIndicator color="#191919" /> : <Text variant="bodyStrong" color="#191919" style={{ fontWeight: '700' }}>카카오로 시작하기</Text>}
            </Pressable>
          )}
          <Button variant="secondary" label="이메일로 시작하기" onPress={() => setShowEmail(true)} />
        </>
      )}>
      <View style={s.hero}><Character type="normal" size={showEmail ? 120 : 200} /></View>
      <Text variant="title1">{showEmail ? (mode === 'signIn' ? '이메일로 로그인' : '이메일로 가입') : '두피를 찍고,\n달라진 걸 확인해요'}</Text>
      <Text color={color.text.secondary}>
        {showEmail ? '촬영한 사진과 결과는 내 계정에만 저장돼요.' : '같은 자리를 꾸준히 찍으면, 샴푸나 습관을 바꾼 뒤 무엇이 달라졌는지 보여드려요.'}
      </Text>
      {showEmail && (
        <>
          <TextInput style={s.input} placeholderTextColor={color.text.tertiary} placeholder="name@example.com" autoCapitalize="none" keyboardType="email-address"
            value={email} onChangeText={setEmail} accessibilityLabel="이메일" />
          <TextInput style={s.input} placeholderTextColor={color.text.tertiary} placeholder="비밀번호 6자 이상" secureTextEntry value={password}
            onChangeText={setPassword} accessibilityLabel="비밀번호" />
        </>
      )}
      {error && <Text variant="caption" color={color.text.danger}>{error}</Text>}
      {info && <Text variant="caption" color={color.text.accent}>{info}</Text>}
      {!showEmail && <Text variant="micro" color={color.text.tertiary}>두피로그는 의료 진단이 아니에요. 사진으로 살펴본 참고 기록이에요.</Text>}
    </Screen>
  );
}

const s = StyleSheet.create({
  // 카카오 로그인 버튼 가이드 색 (브랜드 규정)
  stage: { flex: 1, backgroundColor: palette.lavender },
  // 위 글씨 영역 : 캐릭터 영역 = 0.7 : 1.3 (첫 화면은 캐릭터를 더 크게, 더 위로). 글씨는 위 영역 가운데
  stageHead: { flex: 0.7, alignItems: 'center', justifyContent: 'center', gap: space.xs, paddingHorizontal: space.lg, paddingTop: space.xl },
  onBody: { paddingHorizontal: space.lg, paddingBottom: space.md, gap: space.sm },
  hero: { alignItems: 'center', backgroundColor: palette.lavender, borderRadius: radius.xl, paddingTop: space.lg, marginTop: space.md, overflow: 'hidden' },
  emailOnBody: { height: 54, borderRadius: radius.full, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  kakao: { height: 54, borderRadius: radius.full, backgroundColor: '#FEE500', alignItems: 'center', justifyContent: 'center' },
  input: { ...type.body, height: 52, borderWidth: 1, borderColor: color.border.default, borderRadius: radius.md, paddingHorizontal: space.md, color: color.text.primary },
});
