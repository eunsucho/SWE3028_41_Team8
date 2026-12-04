import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { openCapture } from '@/capture/openCapture';
import { DetailView } from '@/components/detail/DetailView';
import { indexOfObservation, useMeasurements } from '@/components/detail/useMeasurements';
import { Doppel } from '@/components/Doppel';
import { GUTTER, Stage, Title } from '@/components/onboarding/kit';
import { RetryScreen } from '@/components/RetryScreen';
import { Button } from '@/components/ui';
import { soft } from '@/theme/tokens';

/** 상세 탭: 가장 최근 측정부터, 날짜를 넘겨 지난 측정도 본다. 다른 화면에 갔다 오면 다시 최근 측정 */
export default function DetailTab() {
  const { measurements, failed, experiments, reload } = useMeasurements();
  const [picked, setPicked] = useState<string | undefined>();
  useFocusEffect(useCallback(() => () => setPicked(undefined), []));

  if (failed) return <RetryScreen onRetry={reload} />;
  if (!measurements) return <View style={{ flex: 1, backgroundColor: soft.page }} />;
  if (!measurements.length) {
    return (
      <Stage scroll={false}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 28 }}>
          <Doppel width={150} blank expr="hello" shadow={0.24} />
          <Title size={22}>{'찍은 기록을\n여기서 자세히 볼 수 있어요'}</Title>
          <Button label="두피 찍기" icon="camera" onPress={openCapture} style={{ alignSelf: 'stretch', marginHorizontal: GUTTER }} />
        </View>
      </Stage>
    );
  }
  const index = indexOfObservation(measurements, picked);
  return (
    <DetailView key={measurements[index].id} measurements={measurements} index={index} onIndex={(i) => setPicked(measurements[i].id)}
      experiments={experiments} onDeleted={() => { setPicked(undefined); reload(); }} />
  );
}
