import { useState } from 'react';
import { Platform, Switch, View } from 'react-native';

import { Button, Card, Divider, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { requestReminderPermission, syncReminders } from '@/notifications/reminders';
import { useSession } from '@/state/session';
import { color, space } from '@/theme/tokens';

export default function My() {
  const { session, profile, refreshProfile } = useSession();
  const consent = profile?.consent;
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  async function setPush(on: boolean) {
    if (on && !(await requestReminderPermission())) {
      setDone('휴대폰 설정에서 두피로그 알림을 허용해 주세요.');
      return;
    }
    await backend.updateProfile({ consent: { ...profile?.consent, push: on } });
    await refreshProfile();
    await syncReminders().catch(() => {});
  }

  async function seed() {
    await backend.seedSample?.();
    setDone('4주 샴푸 실험이 끝난 예시 기록을 채웠어요. 홈·기록·실험 탭을 확인해 보세요.');
  }

  async function wipe() {
    if (!confirm) return setConfirm(true);
    setBusy(true);
    try {
      await backend.deleteAllMyData();
      setDone('기록·사진·실험을 모두 지웠어요.');
    } catch {
      setDone('지우지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }

  return (
    <Screen>
      <View style={{ height: space.xl }} />
      <Text variant="title1">마이</Text>
      <Card>
        <Text variant="caption" color={color.text.secondary}>계정</Text>
        <Text variant="headline">{session?.email ?? '이메일 없음'}</Text>
        <Divider />
        <Text variant="caption" color={color.text.secondary}>
          {backend.kind === 'demo' ? '데모 모드 (기록이 저장되지 않아요)' : '클라우드에 저장 중'}
        </Text>
        {Platform.OS !== 'web' && (
          <>
            <Divider />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <View style={{ flex: 1 }}>
                <Text variant="label">실험 촬영일 알림</Text>
                <Text variant="caption" color={color.text.secondary}>촬영하는 요일 저녁 8시</Text>
              </View>
              <Switch value={Boolean(consent?.push)} onValueChange={setPush} trackColor={{ true: color.bg.accent, false: color.bg.muted }} />
            </View>
          </>
        )}
      </Card>
      <Card tone="subtle">
        <Text variant="caption" color={color.text.secondary}>
          두피로그는 의료기기가 아니에요. 결과는 참고용 관찰 기록이며, 가려움·통증·급격한 탈모가 있다면 피부과 진료를 받아 주세요.
        </Text>
      </Card>
      {backend.seedSample && (
        <Button variant="secondary" label="시연용 예시 기록 채우기" onPress={seed} />
      )}
      <Button variant="secondary" label="로그아웃" onPress={() => backend.signOut()} />

      <View style={{ height: space.lg }} />
      <Text variant="headline">내 데이터</Text>
      <Text variant="caption" color={color.text.secondary}>
        두피 사진은 민감한 정보예요. 언제든 전부 지울 수 있어요. 지운 기록은 되돌릴 수 없어요.
      </Text>
      <Button variant="ghost" loading={busy} onPress={wipe}
        label={confirm ? '한 번 더 누르면 모든 기록이 지워져요' : '내 기록·사진 모두 삭제'} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
      {done && <Text variant="caption" color={color.text.secondary}>{done}</Text>}
    </Screen>
  );
}
