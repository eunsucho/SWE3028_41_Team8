import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { backend, type Experiment, type Observation } from '@/data';
import { groupMeasurements, type Measurement } from '@/domain/detail';

/** 상세 화면이 쓰는 측정 목록 (최근 100번 촬영을 묶음) + 해보기. 화면에 들어올 때마다 다시 읽는다 */
export function useMeasurements() {
  const [observations, setObservations] = useState<Observation[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [experiments, setExperiments] = useState<Experiment[]>([]);

  const reload = useCallback(() => {
    backend.listExperiments().then(setExperiments).catch(() => {});
    // 못 읽으면 이미 읽은 목록을 그대로 둔다
    return backend.listSpotRecords(100).then((l) => { setObservations(l); setFailed(false); }, () => setFailed(true));
  }, []);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  const measurements: Measurement[] | null = observations ? groupMeasurements(observations) : null;
  return { measurements, failed: failed && !observations, experiments, reload };
}

/** 기록 id가 들어 있는 측정의 자리 (없으면 0 = 가장 최근) */
export function indexOfObservation(measurements: Measurement[], id: string | undefined): number {
  if (!id) return 0;
  const i = measurements.findIndex((m) => Object.values(m.spots).some((o) => o?.id === id));
  return i < 0 ? 0 : i;
}
