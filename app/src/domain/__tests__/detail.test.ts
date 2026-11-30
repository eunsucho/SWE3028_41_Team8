import type { Observation } from '@/data/types';
import {
  captureCounts, chartSymptom, groupMeasurements, measurementLabel, measurementLevel, monthlyAverages, monthlyHeadline, symptomRowsView, worstLevel,
} from '../detail';

const item = (expected: number) => ({ grade: Math.round(expected), expected, probs: [0.25, 0.25, 0.25, 0.25] });

/** 붉은기·기름기만 바꿔 가며 쓰는 완료 기록 */
function obs(id: string, at: string, { redness = 0, oil = 0 } = {}, site = 'crown', status: Observation['status'] = 'done'): Observation {
  return {
    id, user_id: 'u', created_at: at, image_path: `u/${id}/original.jpg`, status, error_code: null, washed_hours_ago: 12, tags: [],
    experiment_id: null, model_version: 'm', prev_observation_id: null, changes: {}, condition_match: null, site,
    result: {
      status: 'ok', scalp_type: 'sensitive',
      items: {
        micro_keratin: item(0), excess_sebum: item(oil), inter_follicular_erythema: item(redness),
        follicular_pustule: item(0), dandruff: item(0), hair_loss: item(0),
      },
    } as never,
  };
}

describe('측정 묶기', () => {
  it('서로 다른 자리를 30분 안에 찍으면 한 측정, 최근 순', () => {
    const list = [
      obs('a', '2026-11-28T05:00:00Z'),
      obs('b', '2026-11-28T05:03:00Z', {}, 'front'),
      obs('c', '2026-11-28T05:40:00Z', {}, 'left'), // 30분 넘음 → 새 측정
      obs('d', '2026-11-29T05:00:00Z'),
      obs('e', '2026-11-29T05:01:00Z'), // 같은 자리 또 → 새 측정
      obs('x', '2026-11-29T06:00:00Z', {}, 'crown', 'error'), // 완료 아님 → 뺌
    ];
    const ms = groupMeasurements(list);
    expect(ms.map((m) => Object.keys(m.spots).join(','))).toEqual(['crown', 'crown', 'left', 'crown,front']);
    expect(ms[3]).toMatchObject({ id: 'a', at: '2026-11-28T05:00:00Z' });
  });

  it('자리가 없는 예전 기록은 정수리로 본다', () => {
    expect(Object.keys(groupMeasurements([obs('a', '2026-11-28T05:00:00Z', {}, null as never)])[0].spots)).toEqual(['crown']);
  });

  it('가장 높은 단계', () => {
    expect(worstLevel({ oil: 0.2, redness: 1.6 })).toBe(2);
    expect(worstLevel({})).toBeNull();
    const [m] = groupMeasurements([obs('a', '2026-11-28T05:00:00Z', { redness: 2.6 }), obs('b', '2026-11-28T05:02:00Z', { oil: 0.8 }, 'front')]);
    expect(measurementLevel(m)).toBe(3);
  });

  it('날짜 표시', () => {
    expect(measurementLabel(new Date(2026, 10, 28, 14, 2).toISOString())).toBe('11.28 (토) 14:02');
  });
});

describe('증상 줄', () => {
  it('심한 순, 흔들림 기준을 넘게 바뀐 것만 변화 말', () => {
    const rows = symptomRowsView({ oil: 0.9, redness: 1.6, flake: 0.1 }, { oil: 1.0, redness: 2.2, flake: 0.1 });
    expect(rows.map((r) => r.label)).toEqual(['붉은기', '기름기', '각질']);
    expect(rows[0]).toMatchObject({ level: 2, change: { word: '지난번보다 줄었어요', tone: 'better' } });
    expect(rows[1].change).toBeNull();
    expect(rows.map((r) => r.score)).toEqual([68, 82, 98]); // 점수 = 100 − 20×정도 (높을수록 좋음)
  });
  it('탈모도 한 줄로 나온다 (점수 포함)', () => {
    const rows = symptomRowsView({ oil: 0.9, hair: 2.0 }, null);
    expect(rows.map((r) => r.key)).toEqual(['hair', 'oil']);
    expect(rows[0]).toMatchObject({ label: '탈모', level: 2, score: 60 });
  });
  it('지난번이 없으면 변화 말 없음', () => {
    expect(symptomRowsView({ oil: 1.2 }, null)[0].change).toBeNull();
  });
});

describe('홈 이번 달·월별 변화', () => {
  const today = new Date(2026, 10, 28, 12); // 토요일
  it('이번 주(월~일)와 이번 달 횟수', () => {
    const list = [
      obs('a', new Date(2026, 10, 24, 9).toISOString()), // 화 (이번 주)
      obs('b', new Date(2026, 10, 27, 9).toISOString()), // 금 (이번 주)
      obs('c', new Date(2026, 10, 20, 9).toISOString()), // 지난주
      obs('d', new Date(2026, 9, 30, 9).toISOString()), // 지난달
      obs('e', new Date(2026, 10, 25, 9).toISOString(), {}, 'crown', 'error'),
    ];
    expect(captureCounts(list, today)).toEqual({ week: 2, month: 3 });
  });

  it('달마다 평균, 기록 없는 달은 null', () => {
    const list = [
      obs('a', new Date(2026, 7, 10).toISOString(), { redness: 2.0 }),
      obs('b', new Date(2026, 7, 20).toISOString(), { redness: 1.6 }),
      obs('c', new Date(2026, 10, 5).toISOString(), { redness: 0.8 }),
    ];
    const pts = monthlyAverages(list, 'redness', today);
    expect(pts.map((p) => p.label)).toEqual(['8월', '9월', '10월', '11월']);
    expect(pts[0].avg).toBeCloseTo(1.8, 5);
    expect(pts[1]).toMatchObject({ avg: null, count: 0 });
    expect(monthlyHeadline(pts, 'redness')).toBe('8월보다\n붉은기가 줄었어요');
  });

  it('흔들림 안쪽이면 큰 변화 없음, 한 달뿐이면 아직', () => {
    const pts = [
      { key: '2026-10', label: '10월', avg: 1.0, count: 2 },
      { key: '2026-11', label: '11월', avg: 1.2, count: 3 },
    ];
    expect(monthlyHeadline(pts, 'oil')).toBe('10월과 비교해\n기름기는 큰 변화가 없어요');
    expect(monthlyHeadline([pts[1]], 'oil')).toBe('한 달 기록이 더 쌓이면\n달마다 비교해 드려요');
  });

  it('그래프 증상: 지금 가장 눈에 띄는 것, 없으면 유형 주목 증상', () => {
    expect(chartSymptom({ redness: 1.2, oil: 0.6 }, 'oily')).toBe('redness');
    expect(chartSymptom({ redness: 0.1 }, 'oily')).toBe('oil');
  });
});
