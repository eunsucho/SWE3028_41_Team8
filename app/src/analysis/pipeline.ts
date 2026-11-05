// 관측 1건을 폰에서 처리 (서버 server/app/pipeline.py process_observation과 같은 순서):
// 분석 → 품질 실패면 error(quality_low) → 직전 완료 기록과 비교 → 결과 기록. 어떤 실패든 "분석 중"에 갇히지 않게 error로 남긴다.
import type { Observation } from '@/data/types';
import type { AnalysisResult } from '@/domain/items';
import { compareWithPrevious } from './compare';

export type ResultPatch = Partial<
  Pick<Observation, 'status' | 'error_code' | 'result' | 'model_version' | 'prev_observation_id' | 'changes' | 'condition_match'>
>;

export type PipelineDeps = {
  analyze: () => Promise<AnalysisResult>;
  /** 이 기록보다 먼저 찍힌 완료 기록 중 가장 최근 것 */
  getPreviousDone: () => Promise<Pick<Observation, 'id' | 'result' | 'washed_hours_ago'> | null>;
  update: (patch: ResultPatch) => Promise<void>;
};

export async function processOnDevice(washedHoursAgo: number | null, deps: PipelineDeps): Promise<'done' | 'error'> {
  // 먼저 processing으로 바꿔 둔다: 분석 화면이 "시작 안 됨"으로 오해하지 않고, 쓰기 권한도 여기서 바로 확인된다
  await deps.update({ status: 'processing', error_code: null });
  try {
    const result = await deps.analyze();
    if (result.status !== 'ok') {
      await deps.update({ status: 'error', error_code: result.status, result, model_version: result.model_version });
      return 'error';
    }
    const prev = await deps.getPreviousDone();
    const cmp = compareWithPrevious(result, washedHoursAgo, prev);
    await deps.update({ status: 'done', error_code: null, result, model_version: result.model_version, ...cmp });
    return 'done';
  } catch (e) {
    await deps.update({ status: 'error', error_code: 'server_error' }).catch(() => {});
    throw e;
  }
}
