// 직전 기록과 비교 (서버 pipeline.py와 같은 규칙): 참고 항목은 빼고, 감은 시간 조건 일치 여부도 함께.
import type { Observation } from '@/data/types';
import { ITEM_ORDER, type AnalysisResult, type Change } from '@/domain/items';
import { CHANGE_THRESHOLD, conditionMatch, judgeChange } from '@/domain/judge';

export { CHANGE_THRESHOLD };

export function compareWithPrevious(
  result: AnalysisResult,
  washedHoursAgo: number | null,
  prev: Pick<Observation, 'id' | 'result' | 'washed_hours_ago'> | null,
  threshold = CHANGE_THRESHOLD,
): { changes: Record<string, Change>; prev_observation_id: string | null; condition_match: boolean | null } {
  const changes: Record<string, Change> = {};
  if (!prev?.result?.items || !result.items) return { changes, prev_observation_id: prev?.id ?? null, condition_match: null };
  for (const key of ITEM_ORDER) {
    const cur = result.items[key];
    const before = prev.result.items[key];
    if (cur && before && !cur.reference_only) changes[key] = judgeChange(before.expected, cur.expected, threshold);
  }
  return { changes, prev_observation_id: prev.id, condition_match: conditionMatch(prev.washed_hours_ago, washedHoursAgo) };
}
