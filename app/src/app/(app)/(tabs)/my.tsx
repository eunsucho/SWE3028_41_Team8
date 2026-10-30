import { View } from 'react-native';

import { Button, Card, Divider, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { useSession } from '@/state/session';
import { color, space } from '@/theme/tokens';

export default function My() {
  const { session, profile } = useSession();
  const consent = profile?.consent;

  return (
    <Screen>
      <View style={{ height: space.xl }} />
      <Text variant="title1">마이</Text>
      <Card>
        <Text variant="caption" color={color.text.secondary}>계정</Text>
        <Text variant="headline">{session?.email ?? '이메일 없음'}</Text>
        <Divider />
        <Text variant="caption" color={color.text.secondary}>
          {`재촬영 알림 ${consent?.push ? '받는 중' : '꺼짐'} · ${backend.kind === 'demo' ? '데모 모드 (기록이 저장되지 않아요)' : '클라우드에 저장 중'}`}
        </Text>
      </Card>
      <Card tone="subtle">
        <Text variant="caption" color={color.text.secondary}>
          두피로그는 의료기기가 아니에요. 결과는 참고용 관찰 기록이며, 가려움·통증·급격한 탈모가 있다면 피부과 진료를 받아 주세요.
        </Text>
      </Card>
      <Button variant="secondary" label="로그아웃" onPress={() => backend.signOut()} />
    </Screen>
  );
}
