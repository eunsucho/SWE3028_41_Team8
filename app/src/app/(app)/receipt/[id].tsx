import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { Receipt, type ReceiptPhoto } from '@/components/result/Receipt';
import { backend, type Observation } from '@/data';
import { formatShortDate } from '@/domain/experiment';
import { RECEIPT_MIN, receiptRows, type ReceiptRow } from '@/domain/receipt';
import type { ScalpType } from '@/domain/scalpType';
import { displayDegrees, isSevere } from '@/domain/symptoms';
import { soft } from '@/theme/tokens';

type Ready = { rows: ReceiptRow[]; type: ScalpType; greasy: boolean; before: ReceiptPhoto; today: ReceiptPhoto };

/** 비교할 지난 기록. 저장된 것이 없으면 바로 앞에 찍은 기록 */
async function previous(obs: Observation): Promise<Observation | null> {
  const saved = obs.prev_observation_id ? await backend.getObservation(obs.prev_observation_id) : null;
  if (saved?.result) return saved;
  const list = await backend.listObservations(50);
  return list.find((o) => o.status === 'done' && o.result && o.created_at < obs.created_at) ?? null;
}

async function photo(o: Observation): Promise<ReceiptPhoto> {
  return { uri: await backend.imageUrl(o.image_path).catch(() => null), date: formatShortDate(new Date(o.created_at)) };
}

async function read(id: string): Promise<Ready | null> {
  const obs = await backend.getObservation(id);
  const prev = obs?.result ? await previous(obs) : null;
  if (!obs?.result || !prev) return null;
  const deg = displayDegrees(obs.result);
  const rows = receiptRows(displayDegrees(prev.result), deg);
  if (rows.length < RECEIPT_MIN) return null;
  const [before, today] = await Promise.all([photo(prev), photo(obs)]);
  return { rows, type: obs.result.scalp_type ?? 'normal', greasy: isSevere(deg.oil), before, today };
}

/** 두 번째 촬영부터의 결과: 영수증 → 자세히 보기(/report). 비교할 기록이 없거나 못 읽으면 바로 상세로 */
export default function ReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [ready, setReady] = useState<Ready | null>(null);
  const more = useCallback(() => router.replace(`/report/${id}`), [id]);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    read(id).catch(() => null).then((r) => {
      if (!alive) return;
      if (r) setReady(r);
      else more();
    });
    return () => { alive = false; };
  }, [id, more]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: soft.stage[0] }} />;
  return <Receipt {...ready} onMore={more} />;
}
