import { summarizeExperiment } from '@/domain/experiment';
import { createDemoBackend, experimentCenters, fakeResult } from '../demoBackend';

describe('fakeResult (데모 결과)', () => {
  it('항목마다 확률 합이 1이고 음수가 없다', () => {
    for (const id of ['a', 'b', 'c', 'd']) {
      for (const it of Object.values(fakeResult(id).items ?? {})) {
        expect(it.probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 3);
        expect(Math.min(...it.probs)).toBeGreaterThanOrEqual(0);
      }
    }
  });
  it('같은 id는 같은 결과, 다른 id는 단계가 흩어진다', () => {
    expect(fakeResult('x')).toEqual(fakeResult('x'));
    const grades = new Set(Array.from({ length: 20 }, (_, i) => fakeResult(`id-${i}`).items!.excess_sebum.grade));
    expect(grades.size).toBeGreaterThanOrEqual(3);
  });
});

describe('데모 백엔드: 실험 흐름', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('실험 만들기 → 기준 사진 → 기록 → 상세에 모인다 → 삭제', async () => {
    const be = createDemoBackend();
    const exp = await be.createExperiment({
      title: '새 샴푸', change_type: 'shampoo', start_at: '2026-11-02', end_at: '2026-11-29', schedule_days: [1, 4],
    });
    expect(exp.status).toBe('running');

    const base = await be.createObservation({ imageUri: 'file://a.jpg', washedHoursAgo: 9, tags: [], experimentId: exp.id, baseline: true });
    jest.advanceTimersByTime(1000); // 원래 시각 차이를 만들기 위해
    const rec = await be.createObservation({ imageUri: 'file://b.jpg', washedHoursAgo: 9, tags: [], experimentId: exp.id });
    await be.createObservation({ imageUri: 'file://c.jpg', washedHoursAgo: 9, tags: [] }); // 실험 밖 기록
    jest.advanceTimersByTime(5000);

    const detail = await be.getExperimentDetail(exp.id);
    expect(detail!.observations.map((o) => o.id).sort()).toEqual([base.id, rec.id].sort());
    expect(detail!.baselineIds).toEqual([base.id]);
    expect(detail!.observations.every((o) => o.status === 'done')).toBe(true);

    await be.deleteObservation(base.id);
    expect((await be.getExperimentDetail(exp.id))!.baselineIds).toEqual([]);

    await be.setExperimentStatus(exp.id, 'finished');
    expect((await be.listExperiments())[0].status).toBe('finished');

    await be.deleteAllMyData();
    expect(await be.listObservations()).toEqual([]);
    expect(await be.listExperiments()).toEqual([]);
  });
});

describe('데모 실험 이야기', () => {
  it('실험 기록이 쌓일수록 피지·각질·비듬 점수가 내려가고, 나머지는 그대로', () => {
    const a = experimentCenters('exp-1', 0);
    const b = experimentCenters('exp-1', 4);
    expect(b.excess_sebum!).toBeLessThan(a.excess_sebum!);
    expect(b.inter_follicular_erythema).toBe(a.inter_follicular_erythema);
  });
});

describe('시연용 예시 기록', () => {
  it('4주 실험이 끝난 상태: 기준 2장, 같은 조건 기록 충분, 좋아진 항목이 있다', async () => {
    const be = createDemoBackend();
    await be.seedSample!();
    const [exp] = await be.listExperiments();
    const d = (await be.getExperimentDetail(exp.id))!;
    const s = summarizeExperiment(d.observations, d.baselineIds);
    expect(s.baselineDone).toBe(2);
    expect(s.status).toBe('ok');
    expect(s.excluded.length).toBe(1); // 감은 지 이틀 기록
    expect(Object.values(s.changes)).toContain('improved');
    expect((await be.listObservations()).length).toBeGreaterThan(10);
  });
});
