import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Doppel } from '@/components/Doppel';
import { GUTTER, Stage, Title, TopBar } from '@/components/onboarding/kit';
import { Button, Text } from '@/components/ui';
import { backend, type Consent } from '@/data';
import { hasRequiredConsent, useSession } from '@/state/session';
import { color, palette, soft } from '@/theme/tokens';

type Key = Exclude<keyof Consent, 'agreed_at'>;
const ITEMS: { key: Key; label: string; required: boolean }[] = [
  { key: 'terms', label: '서비스 이용약관', required: true },
  { key: 'privacy', label: '개인정보 수집·이용', required: true },
  { key: 'sensitive_image', label: '두피 사진 분석', required: true },
  { key: 'non_medical', label: '의학적 진단이 아닌 건강 정보', required: true },
  { key: 'push', label: '촬영 알림 받기', required: false },
];

export default function ConsentScreen() {
  const { session, profile, profileFailed, refreshProfile } = useSession();
  // 선택 항목은 기본 해제 (미리 체크하지 않음)
  const [state, setState] = useState<Record<Key, boolean>>({ terms: false, privacy: false, sensitive_image: false, non_medical: false, push: false });
  const [busy, setBusy] = useState(false);
  // 동의를 저장한 직후에는 아래 '이미 동의함 → 홈'으로 빠지지 않고 두플갱어 소개로 간다
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!session) return <Redirect href="/login" />;
  // 이미 동의한 사람이 (로그인 직후 등) 잘못 들어오면 바로 홈으로
  if (!agreed && (hasRequiredConsent(profile) || (!profile && profileFailed))) return <Redirect href="/" />;

  const all = ITEMS.every((i) => state[i.key]);
  const requiredOk = ITEMS.filter((i) => i.required).every((i) => state[i.key]);

  async function agree() {
    setBusy(true);
    setError(null);
    try {
      await backend.updateProfile({ consent: { ...state, agreed_at: new Date().toISOString() } });
      setAgreed(true);
      await refreshProfile();
      // 새로 온 사람은 두플갱어 소개 → 이름 짓기로 (12/4)
      router.replace('/onboarding/meet');
    } catch {
      setError('저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
      setBusy(false);
    }
  }

  return (
    <Stage background={<View />} top={<TopBar step={0} onBack={null} />} footer={
      <>
        {error && <Text variant="caption" color={color.text.danger} style={{ textAlign: 'center' }}>{error}</Text>}
        <Button label="동의하고 시작하기" onPress={agree} disabled={!requiredOk} loading={busy} />
      </>
    }>
      <Title>시작하기 전에 확인해 주세요</Title>
      <View style={s.char}><Doppel width={148} blank expr={requiredOk ? 'joy' : 'hello'} shadow={0} /></View>
      <View style={s.card}>
        <Pressable style={[s.row, s.all]} accessibilityRole="checkbox" accessibilityState={{ checked: all }}
          onPress={() => setState(Object.fromEntries(ITEMS.map((i) => [i.key, !all])) as Record<Key, boolean>)}>
          <View style={[s.check, all && { backgroundColor: palette.ink, borderColor: palette.ink }]}><Icon name="check" size={16} color={all ? '#FFFFFF' : '#CFCBDA'} /></View>
          <Text variant="headline">전체 동의</Text>
          <Text variant="caption" color={soft.sub}>선택 포함</Text>
        </Pressable>
        {ITEMS.map((i) => (
          <Pressable key={i.key} style={s.row} accessibilityRole="checkbox" accessibilityState={{ checked: state[i.key] }}
            onPress={() => setState({ ...state, [i.key]: !state[i.key] })}>
            <View style={s.tick}><Icon name="check" size={18} color={state[i.key] ? soft.violet : '#CFCBDA'} /></View>
            <Text>{i.label}</Text>
            <Text variant="caption" color={soft.sub}>{i.required ? '필수' : '선택'}</Text>
          </Pressable>
        ))}
      </View>
    </Stage>
  );
}

const s = StyleSheet.create({
  char: { alignItems: 'center', paddingTop: 12 },
  card: { marginHorizontal: GUTTER, backgroundColor: '#FFFFFF', borderRadius: 30, paddingHorizontal: 22, paddingBottom: 10, boxShadow: soft.shadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46 },
  all: { minHeight: 70, borderBottomWidth: 1, borderBottomColor: soft.hair, marginBottom: 6 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: '#D6D3DE', alignItems: 'center', justifyContent: 'center' },
  tick: { width: 26, alignItems: 'center' },
});
