import { ITEM_ORDER } from '@/domain/items';
import { processOnDevice, type ResultPatch } from '../pipeline';
import { buildResult, notScalpResult, qualityLowResult } from '../result';

const q = { focus: 0.6, brightness: 0.5, vignette: 0.3, passed: true, reason: null };
const flat = (p: number[]) => Object.fromEntries(ITEM_ORDER.map((k) => [k, p]));

function deps(analyze: () => Promise<any>, prev: any = null) {
  const patches: ResultPatch[] = [];
  return {
    patches,
    d: { analyze, getPreviousDone: async () => prev, update: async (p: ResultPatch) => void patches.push(p) },
  };
}

describe('processOnDevice (폰 안 처리 순서 = 서버 pipeline)', () => {
  it('processing → 직전 기록과 비교해 done', async () => {
    const before = buildResult(flat([0, 0, 1, 0]), q, null, 'm', 0);
    const { d, patches } = deps(async () => buildResult(flat([0, 1, 0, 0]), q, null, 'm', 0), { id: 'p', result: before, washed_hours_ago: 9 });
    expect(await processOnDevice(9, d)).toBe('done');
    expect(patches[0]).toEqual({ status: 'processing', error_code: null });
    expect(patches[1]).toMatchObject({ status: 'done', prev_observation_id: 'p', condition_match: true });
    expect(patches[1].changes!.excess_sebum).toBe('improved');
  });
  it('품질 실패는 error(quality_low), 비교하지 않음', async () => {
    const { d, patches } = deps(async () => qualityLowResult({ ...q, passed: false, reason: 'focus' }, null, 'm'));
    expect(await processOnDevice(9, d)).toBe('error');
    expect(patches[1]).toMatchObject({ status: 'error', error_code: 'quality_low' });
  });
  it('두피가 아니라고 판정되면 error(not_scalp)로 남기고 비교하지 않는다 (다시 찍기 권유 화면용)', async () => {
    const { d, patches } = deps(async () => notScalpResult(q, null, 'm', 120));
    expect(await processOnDevice(9, d)).toBe('error');
    expect(patches[1]).toMatchObject({ status: 'error', error_code: 'not_scalp', model_version: 'm' });
    expect(patches[1].result).toMatchObject({ status: 'not_scalp', latency_ms: 120 });
  });
  it('분석이 터지면 server_error로 남기고 오류를 올린다', async () => {
    const { d, patches } = deps(async () => { throw new Error('boom'); });
    await expect(processOnDevice(9, d)).rejects.toThrow('boom');
    expect(patches.at(-1)).toEqual({ status: 'error', error_code: 'server_error' });
  });
  it('쓰기 권한이 없으면 분석 전에 바로 실패 (→ 예비 서버로)', async () => {
    const analyze = jest.fn();
    const denied = { code: '42501' };
    await expect(processOnDevice(9, { analyze, getPreviousDone: async () => null, update: async () => { throw denied; } })).rejects.toBe(denied);
    expect(analyze).not.toHaveBeenCalled();
  });
});
