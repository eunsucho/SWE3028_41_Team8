import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DetailView } from '@/components/detail/DetailView';
import { indexOfObservation, useMeasurements } from '@/components/detail/useMeasurements';
import { Stage, Title, TopBar } from '@/components/onboarding/kit';
import { RetryScreen } from '@/components/RetryScreen';
import { soft } from '@/theme/tokens';

/**
 * 기록 하나 열기 (영수증 '자세히 보기', 달력·기록 목록에서 누름). 상세 탭과 같은 화면이고,
 * 그 기록이 든 측정에서 시작하고 날짜를 넘겨 다른 측정도 본다. 움직이는 영수증은 찍은 직후에만 나온다.
 */
export default function Report() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { measurements, failed, experiments, reload } = useMeasurements();
  const [picked, setPicked] = useState(id);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (failed) return <RetryScreen onRetry={reload} />;
  if (!measurements) return <View style={{ flex: 1, backgroundColor: soft.page }} />;
  if (!measurements.length) return <Stage top={<TopBar onBack={close} />}><Title>기록을 찾지 못했어요</Title></Stage>;
  const index = indexOfObservation(measurements, picked);
  return (
    <DetailView key={measurements[index].id} measurements={measurements} index={index} onIndex={(i) => setPicked(measurements[i].id)}
      experiments={experiments} onDeleted={close} onClose={close} />
  );
}
