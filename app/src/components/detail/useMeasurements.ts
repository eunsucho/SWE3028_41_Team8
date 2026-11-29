import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { backend, type Experiment, type Observation } from '@/data';
import { groupMeasurements, type Measurement } from '@/domain/detail';

/** 상세 화면이 쓰는 측정 목록 (최근 100개 기록을 묶음) + 해보기. 화면에 들어올 때마다 다시 읽는다 */
export function useMeasurements() {
  const [observations, setObservations] = useState<Observation[] | null>(null);
  const [experiments, setExperiments] = useState<Experiment[]>([]);

  const reload = useCallback(() => {
    backend.listObservations(100).then(setObservations).catch(() => setObservations([]));
    backend.listExperiments().then(setExperiments).catch(() => {});
  }, []);

  useFocusEffect(reload);

  const measurements: Measurement[] | null = observations ? groupMeasurements(observations) : null;
  return { measurements, experiments, reload };
}

/** 기록 id가 들어 있는 측정의 자리 (없으면 0 = 가장 최근) */
export function indexOfObservation(measurements: Measurement[], id: string | undefined): number {
  if (!id) return 0;
  const i = measurements.findIndex((m) => Object.values(m.spots).some((o) => o?.id === id));
  return i < 0 ? 0 : i;
}
