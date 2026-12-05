import { useState } from 'react';
import { View } from 'react-native';

import { Doppel } from '@/components/Doppel';
import { Stage, Title } from '@/components/onboarding/kit';
import { Button } from '@/components/ui';

/** 인터넷이 끊겨 내 정보를 읽지 못했을 때. 기록이 없는 사람처럼 보이지 않게 한다 */
export function RetryScreen({ onRetry }: { onRetry: () => unknown }) {
  const [busy, setBusy] = useState(false);
  async function retry() {
    setBusy(true);
    await onRetry();
    setBusy(false);
  }
  return (
    <Stage scroll={false} footer={<Button label="다시 불러오기" loading={busy} onPress={retry} />}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 28 }}>
        <Doppel width={150} blank expr="worry" shadow={0.24} />
        <Title size={22} sub="인터넷 연결을 확인해 주세요.">불러오지 못했어요</Title>
      </View>
    </Stage>
  );
}
