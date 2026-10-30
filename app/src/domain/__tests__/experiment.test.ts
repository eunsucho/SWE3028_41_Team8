import type { Observation } from '@/data/types';
import {
  DEFAULT_THRESHOLD,
  experimentHeadline,
  experimentProgress,
  experimentShareText,
  formatSchedule,
  levelOf,
  noiseThreshold,
  parseLocalDate,
  reminderPlan,
  scoresOf,
  summarizeExperiment,
  toLocalDateString,
} from '../experiment';
import type { AnalysisResult } from '../items';

// 항목별 점수(0~3)만 정해서 가짜 분석 결과를 만든다. 확률은 점수가 나오도록 두 단계에 나눠 담는다.
function result(scores: Partial<Record<string, number>>): AnalysisResult {
  const items: NonNullable<AnalysisResult['items']> = {};
  for (const [key, score] of Object.entries(scores)) {
    const s = score ?? 0;
    const lo = Math.floor(s);
    const hi = Math.min(3, lo + 1);
    const probs = [0, 0, 0, 0];
    probs[lo] += hi === lo ? 1 : 1 - (s - lo);
    if (hi !== lo) probs[hi] += s - lo;
    items[key] = { probs, expected: s, grade: Math.round(s), reference_only: key === 'hair_loss' };
  }
  return {
    status: 'ok', model_version: 'test', rule_version: 'test', latency_ms: 0,
    quality: { focus: 1, brightness: 0.5, vignette: 0, passed: true, reason: null }, items,
  };
}

let seq = 0;
function obs(scores: Partial<Record<string, number>> | null, opts: Partial<Observation> = {}): Observation {
  seq += 1;
  return {
    id: `o${seq}`, user_id: 'u', created_at: `2026-11-${String(seq).padStart(2, '0')}T12:00:00.000Z`,
    image_path: 'p', status: scores ? 'done' : 'processing', error_code: null, washed_hours_ago: 9, tags: [],
    experiment_id: 'e', result: scores ? result(scores) : null, model_version: null, prev_observation_id: null,
    changes: {}, condition_match: null, ...opts,
  };
}

describe('scoresOf', () => {
  it('참고 항목(탈모)은 빼고 기대값만 모은다', () => {
    expect(scoresOf(result({ excess_sebum: 2, hair_loss: 1 }))).toEqual({ excess_sebum: 2 });
  });
  it('결과가 없으면 빈 값', () => {
    expect(scoresOf(null)).toEqual({});
  });
});

describe('noiseThreshold (같은 날 두 번 찍은 차이 = 흔들림)', () => {
  it('기준 사진이 1장이면 기본값', () => {
    expect(noiseThreshold([{ excess_sebum: 1 }])).toBe(DEFAULT_THRESHOLD);
  });
  it('두 장의 차이가 기본값보다 작으면 기본값', () => {
    expect(noiseThreshold([{ excess_sebum: 1 }, { excess_sebum: 1.1 }])).toBe(DEFAULT_THRESHOLD);
  });
  it('두 장의 차이가 크면 가장 큰 항목 차이를 쓴다', () => {
    expect(noiseThreshold([{ excess_sebum: 1, dandruff: 0.5 }, { excess_sebum: 1.2, dandruff: 1.0 }])).toBeCloseTo(0.5, 6);
  });
  it('흔들림이 너무 크면 1단계에서 멈춘다 (그 이상은 사진 문제)', () => {
    expect(noiseThreshold([{ excess_sebum: 0 }, { excess_sebum: 3 }])).toBe(1);
  });
});

describe('levelOf', () => {
  it('점수를 가장 가까운 단계로', () => {
    expect(levelOf(0.4)).toBe(0);
    expect(levelOf(1.5)).toBe(2);
    expect(levelOf(3.4)).toBe(3);
    expect(levelOf(-1)).toBe(0);
  });
});

describe('summarizeExperiment', () => {
  it('기준 사진이 아직 분석되지 않았으면 need_baseline', () => {
    const b = obs(null);
    const s = summarizeExperiment([b], [b.id]);
    expect(s.status).toBe('need_baseline');
    expect(s.baselineDone).toBe(0);
  });

  it('기준 사진만 있고 비교할 기록이 없으면 no_records', () => {
    const b = obs({ excess_sebum: 2 });
    expect(summarizeExperiment([b], [b.id]).status).toBe('no_records');
  });

  it('감은 시간이 기준과 다른 기록은 비교에서 빠진다', () => {
    const b = obs({ excess_sebum: 2 }, { washed_hours_ago: 9 });
    const far = obs({ excess_sebum: 0 }, { washed_hours_ago: 48 });
    const s = summarizeExperiment([b, far], [b.id]);
    expect(s.comparable).toHaveLength(0);
    expect(s.excluded.map((o) => o.id)).toEqual([far.id]);
    expect(s.status).toBe('no_records');
  });

  it('최근 같은 조건 기록 2번의 평균을 기준과 비교한다', () => {
    const b1 = obs({ excess_sebum: 2, dandruff: 1 });
    const b2 = obs({ excess_sebum: 2, dandruff: 1 });
    const r1 = obs({ excess_sebum: 2, dandruff: 1 });
    const r2 = obs({ excess_sebum: 1.2, dandruff: 1 });
    const r3 = obs({ excess_sebum: 1.0, dandruff: 1.6 });
    const s = summarizeExperiment([r3, b1, r1, b2, r2], [b1.id, b2.id]);
    expect(s.baselineDone).toBe(2);
    expect(s.comparable.map((o) => o.id)).toEqual([r1.id, r2.id, r3.id]);
    expect(s.current.excess_sebum).toBeCloseTo(1.1, 6); // r2, r3 평균
    expect(s.changes).toEqual({ excess_sebum: 'improved', dandruff: 'same' }); // dandruff 1 → 1.3 은 0.3 이하
    expect(s.status).toBe('ok');
  });

  it('같은 조건 기록이 3번 미만이면 too_few (결과는 보여주되 조심)', () => {
    const b = obs({ excess_sebum: 2 });
    const r = obs({ excess_sebum: 0.5 });
    const s = summarizeExperiment([b, r], [b.id]);
    expect(s.status).toBe('too_few');
    expect(s.changes.excess_sebum).toBe('improved');
  });

  it('실패하거나 분석 중인 기록은 세지 않는다', () => {
    const b = obs({ excess_sebum: 2 });
    const failed = obs(null, { status: 'error', error_code: 'quality_low' });
    const s = summarizeExperiment([b, failed], [b.id]);
    expect(s.comparable).toHaveLength(0);
    expect(s.excluded).toHaveLength(0);
  });
});

describe('experimentHeadline', () => {
  it('변화가 있으면 시작할 때와 비교한 문장', () => {
    expect(experimentHeadline({ excess_sebum: 'improved' })).toBe('시작할 때보다 피지과다는 좋아졌어요');
  });
  it('변화가 없으면', () => {
    expect(experimentHeadline({ excess_sebum: 'same' })).toBe('시작할 때와 비교해 큰 변화가 없어요');
  });
});

describe('날짜', () => {
  it('YYYY-MM-DD를 그 지역 날짜로', () => {
    const d = parseLocalDate('2026-11-02');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 10, 2]);
    expect(toLocalDateString(d)).toBe('2026-11-02');
  });
});

describe('experimentProgress', () => {
  // 2026-11-02는 월요일
  const exp = { start_at: '2026-11-02', end_at: '2026-11-29', schedule_days: [1, 4] };

  it('시작일은 1일째, 촬영 요일이면 오늘 찍는 날', () => {
    const p = experimentProgress(exp, new Date(2026, 10, 2, 21, 0));
    expect(p.day).toBe(1);
    expect(p.totalDays).toBe(28);
    expect(p.isShootDay).toBe(true);
    expect(p.plannedSessions).toBe(1);
    expect(p.finished).toBe(false);
  });

  it('촬영 요일이 아니면 다음 촬영일을 알려준다', () => {
    const p = experimentProgress(exp, new Date(2026, 10, 3, 9, 0)); // 화
    expect(p.isShootDay).toBe(false);
    expect(toLocalDateString(p.nextShootDate!)).toBe('2026-11-05'); // 목
    expect(p.plannedSessions).toBe(1);
  });

  it('지금까지 예정된 촬영 횟수는 지난 촬영 요일 수', () => {
    const p = experimentProgress(exp, new Date(2026, 10, 12, 9, 0)); // 2주차 목요일
    expect(p.plannedSessions).toBe(4); // 11/2, 11/5, 11/9, 11/12
    expect(p.day).toBe(11);
  });

  it('종료일이 지나면 finished, 다음 촬영 없음', () => {
    const p = experimentProgress(exp, new Date(2026, 11, 1, 9, 0));
    expect(p.finished).toBe(true);
    expect(p.day).toBe(28);
    expect(p.nextShootDate).toBeNull();
    expect(p.plannedSessions).toBe(8);
  });
});

describe('formatSchedule', () => {
  it('월요일부터 순서대로, 일요일은 맨 뒤', () => {
    expect(formatSchedule([4, 1])).toBe('월·목');
    expect(formatSchedule([0, 6])).toBe('토·일');
  });
});

describe('reminderPlan (촬영일 알림)', () => {
  it('촬영 요일마다 매주, 요일은 1=일 규칙으로', () => {
    const plan = reminderPlan({ title: '새 샴푸', schedule_days: [4, 1], status: 'running' });
    expect(plan.map((p) => p.weekday)).toEqual([2, 5]); // 월, 목
    expect(plan[0]).toMatchObject({ hour: 20, minute: 0 });
    expect(plan[0].body).toContain('새 샴푸');
  });
  it('시각을 바꿀 수 있다', () => {
    expect(reminderPlan({ title: 'a', schedule_days: [0], status: 'running' }, '07:30')[0]).toMatchObject({ weekday: 1, hour: 7, minute: 30 });
  });
  it('끝난 실험은 알림 없음', () => {
    expect(reminderPlan({ title: 'a', schedule_days: [1], status: 'finished' })).toEqual([]);
  });
});

describe('experimentShareText', () => {
  it('제목·한 줄 결과·바뀐 항목·근거 수·비의료 고지', () => {
    const b1 = obs({ excess_sebum: 2, dandruff: 1 });
    const b2 = obs({ excess_sebum: 2, dandruff: 1 });
    const recs = [obs({ excess_sebum: 1, dandruff: 1 }), obs({ excess_sebum: 1, dandruff: 1 }), obs({ excess_sebum: 0.8, dandruff: 1 })];
    const s = summarizeExperiment([b1, b2, ...recs], [b1.id, b2.id]);
    expect(experimentShareText('새 샴푸', 28, s)).toBe(
      "두피로그 · '새 샴푸' 28일 실험\n시작할 때보다 피지과다는 좋아졌어요\n- 피지과다: 중등도 → 경미\n같은 조건 기록 3번으로 비교 · 의료 진단이 아니에요",
    );
  });
});
