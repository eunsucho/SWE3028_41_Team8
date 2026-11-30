import { Redirect, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Character } from '@/components/Art';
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
  return '로그인하지 못했어요. 인터넷 연결을 확인해 주세요.';
}

// 카카오 로그인은 기본으로 켜져 있다. 끄려면 EXPO_PUBLIC_KAKAO=0 (docs/setup.md)
const KAKAO_ENABLED = process.env.EXPO_PUBLIC_KAKAO !== '0';

/** 캐릭터 그림(assets/char/normal.png) 맨 아래 몸통: 너비의 88.75%, 색 #131016 */
const BODY_W = 0.8875;
const BODY_COLOR = '#131016';

/**
 * 첫 화면 바탕 (11/30): 진한 보라 위→아래 그라데이션 + 캐릭터 뒤 현미경 렌즈 같은 동심원.
 * 동심원 가운데는 살짝 밝게(빛이 모이는 느낌), 바깥 고리는 점점 옅게. 캐릭터 머리카락 색 점 세 개만 포인트로.
 */
function StageBackdrop({ width, height, cy }: { width: number; height: number; cy: number }) {
  const cx = width / 2;
  const rings = [0.34, 0.5, 0.68, 0.88, 1.1].map((k) => k * width);
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#8D77F2" />
          <Stop offset="0.6" stopColor={palette.violet} />
          <Stop offset="1" stopColor="#5F47D1" />
        </LinearGradient>
        <RadialGradient id="lens" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.28" />
          <Stop offset="0.7" stopColor="#FFFFFF" stopOpacity="0.06" />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill="url(#bg)" />
      <Circle cx={cx} cy={cy} r={rings[1]} fill="url(#lens)" />
      {rings.map((r, i) => (
        <Circle key={r} cx={cx} cy={cy} r={r} fill="none" stroke="#FFFFFF" strokeOpacity={0.22 - i * 0.035} strokeWidth={1.2} />
      ))}
      <Circle cx={width * 0.16} cy={cy - width * 0.62} r={5} fill={palette.yellow} />
      <Circle cx={width * 0.86} cy={cy - width * 0.46} r={4} fill={palette.pink} />
      <Circle cx={width * 0.8} cy={cy - width * 0.16} r={3} fill="#FFFFFF" opacity={0.8} />
    </Svg>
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
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // 보라 바탕 위에서는 상태 표시줄 글자를 흰색으로
  useFocusEffect(useCallback(() => {
    if (showEmail) return;
    setStatusBarStyle('light');
    return () => setStatusBarStyle('dark');
  }, [showEmail]));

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

  // 첫 화면 (카카오, 11/29 피드백): 연보라 그라데이션 바탕 → 가운데 제목 → 원본 캐릭터 한 장(움직임 없음, 너비에 꽉 차게)
  // → 캐릭터 몸통을 화면 맨 아래까지 이어 그리고 버튼은 그 몸통 위. 눈·입·머리카락은 버튼에 가리지 않는다
  if (!showEmail) {
    const charSize = Math.min(win.width, win.height * 0.48);
    return (
      <View style={s.stage}>
        <StageBackdrop width={win.width} height={win.height} cy={win.height - insets.bottom - space.md - 150 - charSize * 0.55} />
        <View style={[s.stageHead, { paddingTop: insets.top }]}>
          <Text variant="caption" color={palette.violetPale} style={{ textAlign: 'center', fontWeight: '700', letterSpacing: 1 }}>DUPILOG</Text>
          <Text variant="title1" color="#FFFFFF" style={{ textAlign: 'center' }}>{'내 두피를 알아가는 기록,\n두피로그'}</Text>
        </View>
        <View style={{ alignSelf: 'center', width: charSize }}>
          <Character type="normal" size={charSize} />
        </View>
        {/* 몸통 이어 그리기: 그림 맨 아래 몸통 폭(5.6%~94.4%)·색 그대로 */}
        <View style={[s.onBody, { width: charSize * BODY_W, marginTop: -1, paddingBottom: insets.bottom + space.md }]}>
            {KAKAO_ENABLED && backend.signInWithKakao && (
              <Pressable onPress={kakao} disabled={kakaoBusy} accessibilityRole="button" style={s.kakao}>
                {kakaoBusy ? <ActivityIndicator color="#191919" /> : <Text variant="bodyStrong" color="#191919" style={{ fontWeight: '700' }}>카카오로 시작하기</Text>}
              </Pressable>
            )}
            <Pressable onPress={() => setShowEmail(true)} accessibilityRole="button" style={s.emailOnBody}>
              <Text variant="bodyStrong" color={palette.ink} style={{ fontWeight: '700' }}>이메일로 시작하기</Text>
            </Pressable>
            {error && <Text variant="caption" color={palette.pink} style={{ textAlign: 'center' }}>{error}</Text>}
            <Text variant="micro" color="rgba(255,255,255,0.6)" style={{ textAlign: 'center' }}>본 서비스에서 제공하는 정보는 일반적인 건강 정보이며, 의학적 진단이나 치료를 대체할 수 없습니다.</Text>
        </View>
      </View>
    );
  }

  return (
    <Screen
      footer={showEmail ? (
        <>
          <Button label={mode === 'signIn' ? '로그인' : '가입하기'} onPress={submit} disabled={!valid} loading={busy} />
          <Button variant="ghost" label={mode === 'signIn' ? '이메일로 가입하기' : '이미 계정이 있어요'}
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
      <Text>
        {showEmail ? '사진과 결과는 내 계정에만 저장돼요.' : '샴푸나 습관을 바꾼 뒤 무엇이 달라졌는지 보여드려요.'}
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
      {!showEmail && <Text variant="micro" color={color.text.tertiary}>본 서비스에서 제공하는 정보는 일반적인 건강 정보이며, 의학적 진단이나 치료를 대체할 수 없습니다.</Text>}
    </Screen>
  );
}

const s = StyleSheet.create({
  // 카카오 로그인 버튼 가이드 색 (브랜드 규정)
  stage: { flex: 1, backgroundColor: palette.violet },
  // 제목은 캐릭터 위 남은 공간의 가운데
  stageHead: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg, gap: space.xs },
  onBody: { alignSelf: 'center', backgroundColor: BODY_COLOR, paddingHorizontal: space.md, paddingTop: space.xs, gap: space.sm },
  hero: { alignItems: 'center', backgroundColor: palette.lavender, borderRadius: radius.xl, paddingTop: space.lg, marginTop: space.md, overflow: 'hidden' },
  emailOnBody: { height: 54, borderRadius: radius.full, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  kakao: { height: 54, borderRadius: radius.full, backgroundColor: '#FEE500', alignItems: 'center', justifyContent: 'center' },
  input: { ...type.body, height: 52, borderWidth: 1, borderColor: color.border.default, borderRadius: radius.md, paddingHorizontal: space.md, color: color.text.primary },
});
