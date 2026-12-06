import { backend } from '@/data';

import { quickSpot, SPOTS, type SpotKey } from './spots';

const isSpot = (v: unknown): v is SpotKey => SPOTS.some((s) => s.key === v);

/** 간편 촬영 자리: 이번에 고른 곳 → 마지막 간편 촬영 기록의 자리 → 정수리 */
export async function mainSpot(): Promise<SpotKey> {
  const picked = quickSpot.get();
  if (picked) return picked;
  const list = await backend.listObservations(10).catch(() => []);
  const last = list.find((o) => !o.spots);
  return isSpot(last?.site) ? last.site : 'crown';
}
