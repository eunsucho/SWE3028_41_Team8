import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DetailView } from '@/components/detail/DetailView';
import { indexOfObservation, useMeasurements } from '@/components/detail/useMeasurements';
import { Text } from '@/components/ui';
import { color, space } from '@/theme/tokens';

/**
 * 기록 하나 열기 (분석 직후, 달력·기록 목록에서 누름). 11/29부터 상세 탭과 같은 화면 (Figma 19번 D1),
 * 그 기록이 든 측정에서 시작하고 날짜를 넘겨 다른 측정도 본다. 예전 리포트(지난번→오늘 캐릭터·머리 지도)는 이 화면으로 바뀜.
 */
export default function Report() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { measurements, experiments } = useMeasurements();
  const [picked, setPicked] = useState<number | null>(null);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!measurements) return <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.subtle }} />;
  if (!measurements.length) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.subtle, padding: space.lg }}>
        <Text>기록을 찾지 못했어요.</Text>
      </SafeAreaView>
    );
  }
  const index = Math.min(picked ?? indexOfObservation(measurements, id), measurements.length - 1);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.subtle }} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xl }}>
        <DetailView key={measurements[index].id} measurements={measurements} index={index} onIndex={setPicked}
          experiments={experiments} onDeleted={close} onClose={close} />
      </ScrollView>
    </SafeAreaView>
  );
}
