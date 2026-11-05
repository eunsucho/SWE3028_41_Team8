import type { Observation } from '@/data/types';
import { insightSentence, tagInsights } from '../insights';
import type { AnalysisResult } from '../items';

function result(scores: Record<string, number>): AnalysisResult {
  const items: NonNullable<AnalysisResult['items']> = {};
  for (const [k, v] of Object.entries(scores)) {
    items[k] = { probs: [1, 0, 0, 0], expected: v, grade: Math.round(v), reference_only: k === 'hair_loss' };
  }
  return {
    status: 'ok', model_version: 't', rule_version: 't', latency_ms: 0,
    quality: { focus: 1, brightness: 0.5, vignette: 0, passed: true, reason: null }, items,
  };
}

let n = 0;
function obs(tags: string[], scores: Record<string, number> | null): Observation {
  n += 1;
  return {
    id: `o${n}`, user_id: 'u', created_at: new Date(2026, 10, n).toISOString(), image_path: 'p',
    status: scores ? 'done' : 'error', error_code: null, washed_hours_ago: 9, tags, experiment_id: null,
    result: scores ? result(scores) : null, model_version: null, prev_observation_id: null, changes: {}, condition_match: null,
  };
}

describe('tagInsights', () => {
  it('태그가 붙은 날과 아닌 날의 평균 차이가 큰 항목을 찾는다', () => {
    const list = [
      obs(['음주'], { excess_sebum: 2.5, dandruff: 1 }),
      obs(['음주'], { excess_sebum: 2.1, dandruff: 1 }),
      obs([], { excess_sebum: 1.0, dandruff: 1.1 }),
      obs([], { excess_sebum: 1.2, dandruff: 0.9 }),
    ];
    const [top] = tagInsights(list);
    expect(top.tag).toBe('음주');
    expect(top.item).toBe('oily'); // 피지 → 지성
    expect(top.diff).toBeCloseTo(1.2, 6);
    expect(top.withCount).toBe(2);
    expect(top.withoutCount).toBe(2);
  });

  it('어느 쪽이든 기록이 2번 미만이면 말하지 않는다', () => {
    const list = [obs(['음주'], { excess_sebum: 3 }), obs([], { excess_sebum: 0 }), obs([], { excess_sebum: 0 })];
    expect(tagInsights(list)).toEqual([]);
  });

  it('차이가 0.5단계 미만이면 말하지 않는다', () => {
    const list = [
      obs(['운동'], { excess_sebum: 1.2 }), obs(['운동'], { excess_sebum: 1.2 }),
      obs([], { excess_sebum: 1.0 }), obs([], { excess_sebum: 1.0 }),
    ];
    expect(tagInsights(list)).toEqual([]);
  });

  it('참고 항목(탈모)과 실패한 기록은 빼고, 차이가 큰 순서로', () => {
    const list = [
      obs(['스트레스', '음주'], { dandruff: 2, hair_loss: 3 }),
      obs(['스트레스'], { dandruff: 2, hair_loss: 3 }),
      obs(['음주'], { dandruff: 1.6, hair_loss: 0 }),
      obs([], { dandruff: 0.5, hair_loss: 0 }),
      obs([], { dandruff: 0.5, hair_loss: 0 }),
      obs(['스트레스'], null),
    ];
    const res = tagInsights(list);
    expect(res.map((r) => r.tag)).toEqual(['스트레스', '음주']);
    expect(res.every((r) => r.item === 'dandruff')).toBe(true);
  });
});

describe('insightSentence', () => {
  it('심해진 경우', () => {
    expect(insightSentence({ tag: '음주', item: 'oily', diff: 1.2, withMean: 2.3, withoutMean: 1.1, withCount: 2, withoutCount: 3 }))
      .toBe("'음주' 표시한 날은 지성 정도가 평소보다 높았어요");
  });
  it('덜한 경우', () => {
    expect(insightSentence({ tag: '운동', item: 'dandruff', diff: -0.8, withMean: 0.2, withoutMean: 1, withCount: 2, withoutCount: 2 }))
      .toBe("'운동' 표시한 날은 비듬성 정도가 평소보다 낮았어요");
  });
});
