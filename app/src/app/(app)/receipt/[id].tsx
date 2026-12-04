import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { placesWord } from '@/capture/spots';
import { Receipt, type ReceiptPhoto } from '@/components/result/Receipt';
import { backend, type Observation } from '@/data';
import { groupMeasurements } from '@/domain/detail';
import { formatShortDate } from '@/domain/experiment';
import { josa } from '@/domain/firstTrial';
import { RECEIPT_MIN, receiptRows, type ReceiptRow } from '@/domain/receipt';
import type { ScalpType } from '@/domain/scalpType';
import { combineSpots, shotSpots, SPOT_NAME, worstSpot } from '@/domain/spots';
import { displayDegrees, isSevere } from '@/domain/symptoms';
import { soft } from '@/theme/tokens';

type Ready = { rows: ReceiptRow[]; type: ScalpType; greasy: boolean; before: ReceiptPhoto; today: ReceiptPhoto; title?: string };

async function photo(o: Observation, where: string): Promise<ReceiptPhoto> {
  return { uri: await backend.imageUrl(o.image_path).catch(() => null), date: `${formatShortDate(new Date(o.created_at))}${where}` };
}

/** 이 촬영과, 같은 자리를 하나라도 찍은 가장 가까운 지난 촬영. 둘 다 찍은 자리끼리만 비교한다 */
async function read(id: string): Promise<Ready | null> {
  const list = groupMeasurements(await backend.listSpotRecords(50));
  const i = list.findIndex((m) => Object.values(m.spots).some((o) => o?.id === id));
  if (i < 0) return null;
  const { spots } = list[i];
  const prev = list.slice(i + 1).find((m) => shotSpots(spots).some((k) => m.spots[k]));
  if (!prev) return null;
  const keys = shotSpots(spots).filter((k) => prev.spots[k]);
  const rows = receiptRows(displayDegrees(combineSpots(prev.spots, keys)), displayDegrees(combineSpots(spots, keys)));
  if (rows.length < RECEIPT_MIN) return null;
  // 정밀이 끼어 있으면 어느 자리끼리 비교했는지 알려 준다. 사진은 그중 가장 심한 자리
  const multi = shotSpots(spots).length > 1 || shotSpots(prev.spots).length > 1;
  const spot = worstSpot(spots, keys);
  const where = multi ? ` ${SPOT_NAME[spot]}` : '';
  const title = !multi ? undefined : keys.length === 1 ? `지난번 ${josa(SPOT_NAME[spot], '과', '와')} 비교해 볼게요` : `${placesWord(keys.length)}을 지난번과 비교해요`;
  const all = combineSpots(spots);
  const [before, today] = await Promise.all([photo(prev.spots[spot]!, where), photo(spots[spot]!, where)]);
  return { rows, type: all?.scalp_type ?? 'normal', greasy: isSevere(displayDegrees(all).oil), before, today, title };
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
