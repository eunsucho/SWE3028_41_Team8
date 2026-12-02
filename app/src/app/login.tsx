import AsyncStorage from '@react-native-async-storage/async-storage';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Character } from '@/components/Art';
import { Doppel } from '@/components/Doppel';
import { tuftsOf, useReduceMotion } from '@/components/FriendCharacter';
import type { ScalpType } from '@/domain/scalpType';
import { INTRO_SEEN_KEY } from '@/state/intro';
import { Button, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { useSession } from '@/state/session';
import { color, fonts, palette, radius, space, type } from '@/theme/tokens';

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

/** 첫 화면 한 줄 (12/3): 로고는 그대로, 이 줄만 돌아가며 바뀐다 */
const LINES = ['내 두피를 알아가는 기록', '눈으로는 못 보던 두피의 기록', '샴푸를 바꾼 날부터의 기록'];
/** 옹기종기 모인 두플갱어 무리: [유형, 크기, 왼쪽, 위] (가운데 기준 좌표, 240×190 상자) */
const CROWD: [string, number, number, number][] = [
  ['oily', 92, 6, 10], ['dandruff', 92, 142, 10], ['sensitive', 80, -22, 66], ['dry', 80, 182, 66], ['normal', 120, 60, 40],
];

/** dupilog 글씨 로고. i의 점만 보라 */
function Logo() {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="dupilog">
      <Text style={s.logo}>dup<Text style={s.logo}>ı</Text>log</Text>
      <View pointerEvents="none" style={s.logoDot} />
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
  const reduce = useReduceMotion();
  // 처음 켠 사람은 안내 3장부터
  useEffect(() => {
    if (session) return;
    // 안내 3장은 잠시 끔 (11/30 피드백: 다시 설계 중). 켜려면 아래 줄을 살린다
    if (SHOW_INTRO) AsyncStorage.getItem(INTRO_SEEN_KEY).then((v) => { if (!v) router.replace('/intro'); }).catch(() => {});
  }, [session]);
  // 한 줄은 2.8초마다, 무리는 하나씩 돌아가며 찡긋
  const [line, setLine] = useState(0);
  const [winker, setWinker] = useState(-1);
  const [hops, setHops] = useState(() => CROWD.map(() => 0));
  useEffect(() => {
    if (showEmail || reduce !== false) return;
    let k = 0;
    const t = setInterval(() => {
      k += 1;
      const w = [4, 0, 3, 1, 2][k % 5];
      setWinker(w);
      setHops((h) => h.map((v, i) => (i === w ? v + 1 : v)));
      if (k % 2 === 0) setLine((l) => (l + 1) % LINES.length);
    }, 1400);
    return () => clearInterval(t);
  }, [showEmail, reduce]);
  const [fade] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduce !== false) return;
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [line, reduce, fade]);
  const insets = useSafeAreaInsets();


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

  // 첫 화면 (12/3): 흰 바탕, 두플갱어 무리 + dupilog 로고 + 바뀌는 한 줄, 아래 카카오 버튼과 이메일 글자 링크
  if (!showEmail) {
    return (
      <View style={[s.stage, { paddingTop: insets.top, paddingBottom: insets.bottom + space.md }]}>
        <View style={s.center}>
          <View style={s.crowd} pointerEvents="none">
            {CROWD.map(([t, size, x, y], i) => (
              <View key={t} style={{ position: 'absolute', left: x, top: y }}>
                <Doppel size={size} colors={tuftsOf(t as ScalpType)} expr={winker === i ? 'wink' : 'calm'} hop={hops[i]} blink={false} />
              </View>
            ))}
          </View>
          <Logo />
          <Animated.View style={{ opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
            <Text style={s.line}>{LINES[line]}</Text>
          </Animated.View>
        </View>
        <View style={s.actions}>
          {KAKAO_ENABLED && backend.signInWithKakao && (
            <Pressable onPress={kakao} disabled={kakaoBusy} accessibilityRole="button" style={s.kakao}>
              {kakaoBusy ? <ActivityIndicator color="#191919" /> : <Text variant="bodyStrong" color="#191919" style={{ fontWeight: '700' }}>카카오로 시작하기</Text>}
            </Pressable>
          )}
          <Pressable onPress={() => setShowEmail(true)} accessibilityRole="button" hitSlop={10} style={{ alignSelf: 'center', paddingVertical: space.xs }}>
            <Text variant="bodyStrong" color={palette.ink}>이메일로 시작하기</Text>
          </Pressable>
          {error && <Text variant="caption" color={color.text.danger} style={{ textAlign: 'center' }}>{error}</Text>}
          <Text variant="micro" color={color.text.secondary} style={{ textAlign: 'center' }}>본 서비스에서 제공하는 정보는 일반적인 건강 정보이며, 의학적 진단이나 치료를 대체할 수 없습니다.</Text>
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
  stage: { flex: 1, backgroundColor: color.bg.canvas },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  crowd: { width: 240, height: 160, marginBottom: space.sm },
  logo: { fontFamily: fonts.logo, fontSize: 52, lineHeight: 60, letterSpacing: -1, color: palette.ink },
  logoDot: { position: 'absolute', width: 11, height: 11, borderRadius: 6, backgroundColor: palette.violet, top: 9, left: 99 },
  line: { fontSize: 18, lineHeight: 26, fontWeight: '500', color: palette.ink, textAlign: 'center' },
  actions: { paddingHorizontal: space.lg, gap: space.sm },
  hero: { alignItems: 'center', backgroundColor: palette.lavender, borderRadius: radius.xl, paddingTop: space.lg, marginTop: space.md, overflow: 'hidden' },
  kakao: { height: 54, borderRadius: radius.full, backgroundColor: '#FEE500', alignItems: 'center', justifyContent: 'center' },
  input: { ...type.body, height: 52, borderWidth: 1, borderColor: color.border.default, borderRadius: radius.md, paddingHorizontal: space.md, color: color.text.primary },
});
