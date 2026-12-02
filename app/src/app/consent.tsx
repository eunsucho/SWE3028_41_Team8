import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Character } from '@/components/Art';
import { Button, Divider, Notice, Screen, Text } from '@/components/ui';
import { backend, type Consent } from '@/data';
import { hasRequiredConsent, useSession } from '@/state/session';
import { color, palette, radius, space } from '@/theme/tokens';

type Key = Exclude<keyof Consent, 'agreed_at'>;
const ITEMS: { key: Key; label: string; required: boolean }[] = [
  { key: 'terms', label: '서비스 이용약관', required: true },
  { key: 'privacy', label: '개인정보 수집·이용 (앱 사용 기록 포함)', required: true },
  { key: 'sensitive_image', label: '두피 이미지(민감정보) 처리', required: true },
  { key: 'non_medical', label: '비의료 서비스 고지 확인', required: true },
  { key: 'push', label: '재촬영 알림 수신', required: false },
];

function Check({ on }: { on: boolean }) {
  return (
    <View style={[s.check, on && { backgroundColor: color.bg.inverse, borderColor: color.bg.inverse }]}>
      {on && <Icon name="check" size={16} color={color.text.inverse} />}
    </View>
  );
}

export default function ConsentScreen() {
  const { session, profile, refreshProfile } = useSession();
  // 선택 항목은 기본 해제 (미리 체크하지 않음)
  const [state, setState] = useState<Record<Key, boolean>>({ terms: false, privacy: false, sensitive_image: false, non_medical: false, push: false });
  const [busy, setBusy] = useState(false);
  if (!session) return <Redirect href="/login" />;
  // 이미 동의한 사람이 (로그인 직후 등) 잘못 들어오면 바로 홈으로
  if (hasRequiredConsent(profile)) return <Redirect href="/" />;

  const all = ITEMS.every((i) => state[i.key]);
  const requiredOk = ITEMS.filter((i) => i.required).every((i) => state[i.key]);

  async function agree() {
    setBusy(true);
    await backend.updateProfile({ consent: { ...state, agreed_at: new Date().toISOString() } });
    await refreshProfile();
    setBusy(false);
    // 새로 온 사람은 닉네임 → 두플갱어 탄생으로 (12/3)
    router.replace('/onboarding/name');
  }

  return (
    <Screen footer={<Button label="동의하고 시작하기" onPress={agree} disabled={!requiredOk} loading={busy} />}>
      <View style={{ alignItems: 'center', backgroundColor: palette.lavender, borderRadius: radius.xl, paddingTop: space.lg, marginTop: space.md, overflow: 'hidden' }}>
        <Character type="normal" size={140} />
      </View>
      <Text variant="title1">{'시작하기 전에\n확인해 주세요'}</Text>
      <Notice>
        <Text variant="body">
          두피로그는 의료 진단을 하지 않아요. 결과는 현미경 사진으로 살펴본 참고 기록이에요.
        </Text>
      </Notice>
      <Pressable style={s.row} accessibilityRole="checkbox" accessibilityState={{ checked: all }}
        onPress={() => setState(Object.fromEntries(ITEMS.map((i) => [i.key, !all])) as Record<Key, boolean>)}>
        <Check on={all} />
        <Text variant="headline">전체 동의</Text>
      </Pressable>
      <Divider />
      {ITEMS.map((i) => (
        <Pressable key={i.key} style={s.row} accessibilityRole="checkbox" accessibilityState={{ checked: state[i.key] }}
          onPress={() => setState({ ...state, [i.key]: !state[i.key] })}>
          <Check on={state[i.key]} />
          <Text style={{ flex: 1 }}>{`${i.label} (${i.required ? '필수' : '선택'})`}</Text>
        </Pressable>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xs },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: color.border.default, alignItems: 'center', justifyContent: 'center' },
});
