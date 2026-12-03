import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { PICK_MESSAGE, pickPhoto } from '@/capture/pickPhoto';
import { usbCameraSupported } from '@/capture/usbCamera';
import { Doppel } from '@/components/Doppel';
import { Icon } from '@/components/Icon';
import { Button, Text } from '@/components/ui';
import { color, soft } from '@/theme/tokens';
import { Gradient, PhotoFrame, Stage, TextButton, Title, TopBar, useStageWidth } from './kit';

/**
 * 찍어 둔 현미경 사진 올리기 (Figma 26번 5-1). 예시 사진은 넣지 않는다 (12/3): 빈 4:3 틀에 내가 고른 사진이 들어온다.
 * 현미경을 못 쓰는 웹·iOS에서는 촬영 화면 대신 이 화면이 나온다.
 */
export function PhotoStep({ step, onPicked, onBack, onSkip }: { step?: number; onPicked: (uri: string) => void; onBack: () => void; onSkip: () => void }) {
  const [uri, setUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const width = useStageWidth();
  const { height } = useWindowDimensions();

  async function pick() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const r = await pickPhoto();
    setBusy(false);
    if (r.kind === 'picked') setUri(r.uri);
    else if (r.kind === 'denied' || r.kind === 'error') setError(PICK_MESSAGE[r.kind]);
  }

  return (
    <Stage scroll={false} top={<TopBar step={step} onBack={onBack} />}
      background={<><Gradient colors={soft.stage} /><View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '27%', backgroundColor: soft.stageFloor }} /></>}
      footer={
        <>
          {error && <Text variant="caption" color={color.text.danger} style={{ textAlign: 'center' }}>{error}</Text>}
          <Button label={uri ? '이 사진으로 하기' : '사진 고르기'} onPress={() => (uri ? onPicked(uri) : pick())} loading={busy} />
          <TextButton label={uri ? '다른 사진 고르기' : '먼저 둘러보기'} onPress={uri ? pick : onSkip} />
        </>
      }>
      <Title sub="현미경으로 확대해 찍은 사진이어야 해요.">두피 사진을 골라 주세요</Title>
      <Pressable onPress={pick} accessibilityRole="button" accessibilityLabel="사진 고르기" style={{ alignItems: 'center' }}>
        <PhotoFrame uri={uri} width={Math.min(width - 88, 300, height * 0.36)} frame={7} empty={
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" color={soft.violet} size={28} /></View>
        } />
      </Pressable>
      <Text variant="label" style={{ textAlign: 'center', marginTop: 16, opacity: 0.72 }}>
        {usbCameraSupported ? '모공과 머리카락이 크게 보이면 돼요.' : '모공과 머리카락이 크게 보이면 돼요.\n현미경 촬영은 안드로이드 앱에서 할 수 있어요.'}
      </Text>
      <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center', minHeight: 90 }}>
        <Doppel width={Math.min(width * 0.5, 190, height * 0.225)} blank expr={uri ? 'joy' : 'up'} hop={uri ? 1 : 0} shadow={0.36} />
      </View>
    </Stage>
  );
}
