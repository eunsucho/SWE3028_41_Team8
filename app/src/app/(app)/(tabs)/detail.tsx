import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { openCapture } from '@/capture/openCapture';
import { DetailView } from '@/components/detail/DetailView';
import { indexOfObservation, useMeasurements } from '@/components/detail/useMeasurements';
import { Button, Text } from '@/components/ui';
import { color, space } from '@/theme/tokens';

/** 상세 탭 (Figma 19번 D1, 11/29): 가장 최근 측정부터, 날짜를 넘겨 지난 측정도 본다. ?id=기록 id면 그 측정부터 */
export default function DetailTab() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { measurements, experiments, reload } = useMeasurements();
  const [picked, setPicked] = useState<number | null>(null);

  if (!measurements) return <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.subtle }} />;
  const index = Math.min(picked ?? indexOfObservation(measurements, id), Math.max(0, measurements.length - 1));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.subtle }} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xl }}>
        {measurements.length === 0 ? (
          <View style={{ gap: space.md, marginTop: space.sm }}>
            <Text variant="title1">상세</Text>
            <Text>아직 찍은 기록이 없어요. 찍으면 자리별 결과를 여기서 자세히 볼 수 있어요.</Text>
            <Button label="두피 찍기" icon="camera" onPress={openCapture} />
          </View>
        ) : (
          <DetailView key={measurements[index].id} measurements={measurements} index={index} onIndex={setPicked}
            experiments={experiments} onDeleted={() => { setPicked(null); reload(); }} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
