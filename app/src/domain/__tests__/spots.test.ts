import type { SpotKey } from '@/capture/spots';
import type { Observation } from '@/data/types';
import { groupMeasurements } from '../detail';
import { alignSpots, captures, combineSpots, mainSpot, overallDegree, placeLine, samePlaces, spotTrend, worstSpot } from '../spots';
import { symptomDegrees } from '../symptoms';

const item = (expected: number) => ({ grade: Math.round(expected), expected, probs: [0.25, 0.25, 0.25, 0.25] });
let n = 0;
function row(site: SpotKey, v: { oil?: number; red?: number; hair?: number } = {}, at = '2026-12-04T05:00:00Z', status: Observation['status'] = 'done'): Observation {
  return {
    id: `o${++n}`, user_id: 'u', created_at: at, image_path: 'x', status, error_code: null, washed_hours_ago: 12, tags: [], experiment_id: null,
    model_version: 'm', prev_observation_id: null, changes: {}, condition_match: null, site,
    result: status !== 'done' ? null : ({ status: 'ok', scalp_type: 'normal', items: {
      micro_keratin: item(0), excess_sebum: item(v.oil ?? 0), inter_follicular_erythema: item(v.red ?? 0), follicular_pustule: item(0), dandruff: item(0), hair_loss: item(v.hair ?? 0),
    } } as never),
  };
}
const KEYS: SpotKey[] = ['crown', 'front', 'left', 'right', 'back'];
const full = (oil: number[], at?: string, extra: { red?: number[]; hair?: number[] } = {}) => oil.map((o, i) => row(KEYS[i], { oil: o, red: extra.red?.[i], hair: extra.hair?.[i] }, at));
const spots = (rows: Observation[]) => Object.fromEntries(rows.map((o) => [o.site, o])) as Partial<Record<SpotKey, Observation>>;
const oilOf = (o: Observation) => symptomDegrees(o.result).oil;

describe('종합 정도', () => {
  it('가장 심한 곳과 평균의 가운데', () => {
    expect(overallDegree([3, 0, 0, 0, 0])).toBe(1.8); // 평균 0.6이면 묻히고, 최댓값 3이면 한 장에 휘둘린다
    expect(overallDegree([1.5, 1.5, 1.5, 1.5, 1.5])).toBe(1.5);
    expect(overallDegree([2, 2, 2, 0, 0])).toBe(1.6);
    expect(overallDegree([1.2])).toBe(1.2);
  });
  it('간편 촬영은 그 결과 그대로', () => {
    const o = row('crown', { oil: 1.3 });
    expect(captures([o])[0]).toBe(o);
    expect(combineSpots({ crown: o })).toBe(o.result);
  });
  it('지루성은 기름기와 붉은기가 같은 자리에 있을 때만', () => {
    expect(combineSpots(spots(full([2, 0, 0, 0, 0], undefined, { red: [2, 0, 0, 0, 0] })))?.scalp_type).toBe('seborrheic');
    expect(combineSpots(spots(full([2, 0, 0, 0, 0], undefined, { red: [0, 0, 0, 0, 1.8] })))?.scalp_type).toBe('oily');
  });
});

describe('촬영마다 하나로', () => {
  it('자리 기록을 묶고, 실패한 자리는 숨긴 채 지울 때 쓰게 남긴다', () => {
    const ok = full([2, 0, 0, 0]);
    const bad = row('back', {}, '2026-12-04T05:01:00Z', 'error');
    const old = row('crown', { oil: 1 }, '2026-11-20T05:00:00Z');
    const list = captures([bad, ...ok, old]);
    expect(list.map((o) => o.id)).toEqual([ok[0].id, old.id]);
    expect(oilOf(list[0])).toBe(1.25);
    expect(groupMeasurements([bad, ...ok, old])[0].rest).toEqual([bad.id]);
    expect(mainSpot(list[0])).toBe(ok[0]);
  });
  it('정수리 한 장이 실패한 기록은 다시 찍은 기록과 따로 남는다', () => {
    const bad = row('crown', {}, '2026-12-04T05:00:00Z', 'error');
    const again = row('crown', {}, '2026-12-04T05:02:00Z');
    expect(captures([again, bad]).map((o) => o.id)).toEqual([again.id, bad.id]);
  });
  it('모두 분석 중인 정밀 촬영도 하나', () => {
    expect(captures(KEYS.map((k) => row(k, {}, undefined, 'processing')))).toHaveLength(1);
  });
});

describe('비교', () => {
  const quick = row('crown', { oil: 2 }, '2026-11-20T05:00:00Z');
  const now = captures(full([1, 3, 1, 1, 1]))[0];
  it('지난번이 간편이면 정수리끼리만', () => {
    const p = samePlaces(quick, now)!;
    expect(p.keys).toEqual(['crown']);
    expect([p.before, p.now].map((r) => symptomDegrees(r).oil)).toEqual([2, 1]);
  });
  it('지난번도 정밀이면 겹치는 자리끼리', () => {
    const prev = captures(full([1, 1, 1], '2026-11-20T05:00:00Z'))[0];
    expect(samePlaces(prev, now)!.keys).toEqual(['crown', 'front', 'left']);
  });
  it('흐름은 모두에 있는 자리로 다시 계산', () => {
    expect(alignSpots([now, quick]).map(oilOf)).toEqual([1, 2]);
    expect(alignSpots([quick])[0]).toBe(quick);
    const ms = groupMeasurements([...Object.values(now.spots!) as Observation[], quick]);
    expect(spotTrend(ms, ['crown'], 'oil').map((p) => p.score)).toEqual([60, 80]);
    expect(spotTrend(ms, KEYS, 'oil')).toHaveLength(1);
  });
});

describe('어디가 어떤지 한 줄', () => {
  const line = (oil: number[], extra = {}) => placeLine(spots(full(oil, undefined, extra)));
  it.each([
    [[1, 2.4, 1, 0.8, 0.9], '앞머리에 기름기가 가장 많아요'],
    [[0.1, 1.6, 0.2, 0.1, 0.1], '앞머리에만 기름기가 보여요'],
    [[0.2, 2, 1.9, 0.1, 0.3], '앞머리와 왼쪽에\n기름기가 많아요'],
    [[2, 2, 2, 0.1, 0.3], '다섯 곳 중 세 곳에\n기름기가 많아요'],
    [[1.5, 1.6, 1.4, 1.5, 1.5], '다섯 곳 모두 기름기가 보여요'],
    [[0.1, 0.2, 0.1, 0, 0], '다섯 곳 모두 양호해요'],
    [[0.7, 0, 0, 0, 0], '정수리에만 기름기가 보여요'],
    [[1, 1], '두 곳 모두 기름기가 보여요'],
  ])('%j → %s', (oil, text) => expect(line(oil)).toBe(text));
  it('탈모는 참고 지표라서 한 줄·가장 심한 자리에 쓰지 않는다', () => {
    expect(line([0, 0, 0, 0, 0], { hair: [0, 3, 0, 0, 0] })).toBe('다섯 곳 모두 양호해요');
    expect(worstSpot(spots(full([0, 1, 0, 0, 2])))).toBe('back');
  });
});
