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
  pickBaseline,
  nextReminderDates,
  readReminderPrefs,
  reminderLabel,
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
  it('두피 타입별 정도로 바꾸고, 탈모성(참고)·양호는 뺀다', () => {
    expect(scoresOf(result({ excess_sebum: 2, hair_loss: 1 }))).toEqual({ oily: 2 });
  });
  it('결과가 없으면 빈 값', () => {
    expect(scoresOf(null)).toEqual({});
  });
});

describe('noiseThreshold (같은 날 두 번 찍은 차이 = 흔들림)', () => {
  it('기준 사진이 1장이면 기본값', () => {
    expect(noiseThreshold([{ oily: 1 }])).toBe(DEFAULT_THRESHOLD);
  });
  it('두 장의 차이가 기본값보다 작으면 기본값', () => {
    expect(noiseThreshold([{ oily: 1 }, { oily: 1.1 }])).toBe(DEFAULT_THRESHOLD);
  });
  it('두 장의 차이가 크면 가장 큰 항목 차이를 쓴다', () => {
    expect(noiseThreshold([{ oily: 1, dandruff: 0.5 }, { oily: 1.2, dandruff: 1.0 }])).toBeCloseTo(0.5, 6);
  });
  it('흔들림이 너무 크면 1단계에서 멈춘다 (그 이상은 사진 문제)', () => {
    expect(noiseThreshold([{ oily: 0 }, { oily: 3 }])).toBe(1);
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

  it('감은 시간이 기준과 달라도 비교에서 빼지 않는다 (11/29)', () => {
    const b = obs({ excess_sebum: 2 }, { washed_hours_ago: 9 });
    const far = obs({ excess_sebum: 0 }, { washed_hours_ago: 48 });
    const s = summarizeExperiment([b, far], [b.id]);
    expect(s.comparable.map((o) => o.id)).toEqual([far.id]);
    expect(s.excluded).toHaveLength(0);
    expect(s.status).toBe('too_few');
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
    expect(s.current.oily).toBeCloseTo(1.1, 6); // r2, r3 평균
    expect(s.changes).toEqual({ oily: 'improved', dandruff: 'same' }); // dandruff 1 → 1.3 은 0.3 이하
    expect(s.status).toBe('ok');
  });

  it('같은 조건 기록이 3번 미만이면 too_few (결과는 보여주되 조심)', () => {
    const b = obs({ excess_sebum: 2 });
    const r = obs({ excess_sebum: 0.5 });
    const s = summarizeExperiment([b, r], [b.id]);
    expect(s.status).toBe('too_few');
    expect(s.changes.oily).toBe('improved');
  });

  it('실패하거나 분석 중인 기록은 세지 않는다', () => {
    const b = obs({ excess_sebum: 2 });
    const failed = obs(null, { status: 'error', error_code: 'quality_low' });
    const s = summarizeExperiment([b, failed], [b.id]);
    expect(s.comparable).toHaveLength(0);
    expect(s.excluded).toHaveLength(0);
  });
});

describe('pickBaseline (따로 찍는 기준 사진 없음, ADR 0011)', () => {
  // 지역 시각으로 만든 기록 (날짜 경계를 기기 시간대와 맞추려고)
  const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).toISOString();
  const rec = (created_at: string, opts: Partial<Observation> = {}) => obs({ excess_sebum: 1 }, { created_at, ...opts });

  it('시작 전 7일 안의 가장 최근 기록을 기준으로', () => {
    const old = rec(at(2026, 11, 12));
    const recent = rec(at(2026, 11, 18));
    const during = rec(at(2026, 11, 21));
    expect(pickBaseline('2026-11-20', [old, recent], [during])?.id).toBe(recent.id);
  });
  it('시작일에 찍은 기록도 시작 전 기록으로 본다', () => {
    const sameDay = rec(at(2026, 11, 20, 23));
    expect(pickBaseline('2026-11-20', [sameDay], [])?.id).toBe(sameDay.id);
  });
  it('7일보다 오래된 기록뿐이면 기간 안 첫 기록', () => {
    const tooOld = rec(at(2026, 11, 12));
    const first = rec(at(2026, 11, 21));
    const second = rec(at(2026, 11, 24));
    expect(pickBaseline('2026-11-20', [tooOld], [second, first])?.id).toBe(first.id);
  });
  it('분석이 안 끝난 기록은 기준이 될 수 없다', () => {
    const failed = obs(null, { created_at: at(2026, 11, 19), status: 'error' });
    const pending = obs(null, { created_at: at(2026, 11, 21) });
    expect(pickBaseline('2026-11-20', [failed], [pending])).toBeNull();
  });
});

describe('experimentHeadline', () => {
  it('변화가 있으면 시작할 때와 비교한 문장', () => {
    expect(experimentHeadline({ oily: 'improved' })).toBe('시작할 때보다 지성은 좋아졌어요');
  });
  it('변화가 없으면', () => {
    expect(experimentHeadline({ oily: 'same' })).toBe('시작할 때와 비교해 큰 변화가 없어요');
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

describe('nextReminderDates (촬영 알림 주기)', () => {
  const base = { on: true, weekday: 0, hour: 21 } as const; // 일요일 밤 9시
  const now = new Date(2026, 10, 29, 10, 0); // 2026-11-29 (일) 오전 10시
  it('매주: 오늘 그 시각이 아직이면 오늘부터 7일 간격', () => {
    const d = nextReminderDates({ ...base, cadence: 'weekly' }, now, 3);
    expect(d.map((x) => [x.getMonth() + 1, x.getDate(), x.getHours()])).toEqual([[11, 29, 21], [12, 6, 21], [12, 13, 21]]);
  });
  it('2주마다: 기준 주(1/4)부터 짝수 번째 주만, 다시 계산해도 같다', () => {
    const d = nextReminderDates({ ...base, cadence: 'biweekly' }, now, 2);
    expect(d.every((x) => x.getDay() === 0)).toBe(true);
    expect((d[1].getTime() - d[0].getTime()) / 86_400_000).toBe(14);
    const later = nextReminderDates({ ...base, cadence: 'biweekly' }, new Date(2026, 11, 1), 1);
    expect([d[0].getTime(), d[1].getTime()]).toContain(later[0].getTime());
  });
  it('한 달마다: 매달 첫 번째 그 요일', () => {
    const d = nextReminderDates({ ...base, cadence: 'monthly', weekday: 1, hour: 9 }, now, 2);
    expect(d.map((x) => [x.getMonth() + 1, x.getDate(), x.getDay()])).toEqual([[12, 7, 1], [1, 4, 1]]);
  });
  it('모르는 값은 기본값(2주마다, 일요일, 21시, 꺼짐)으로 읽는다', () => {
    expect(readReminderPrefs({ cadence: 'daily', weekday: 9 })).toEqual({ on: false, cadence: 'biweekly', weekday: 0, hour: 21 });
    expect(reminderLabel({ on: true, cadence: 'biweekly', weekday: 0, hour: 21 })).toBe('2주마다 일요일 밤 9시');
  });
});

describe('experimentShareText', () => {
  it('제목·한 줄 결과·바뀐 항목·근거 수·비의료 고지', () => {
    const b1 = obs({ excess_sebum: 2, dandruff: 1 });
    const b2 = obs({ excess_sebum: 2, dandruff: 1 });
    const recs = [obs({ excess_sebum: 1, dandruff: 1 }), obs({ excess_sebum: 1, dandruff: 1 }), obs({ excess_sebum: 0.8, dandruff: 1 })];
    const s = summarizeExperiment([b1, b2, ...recs], [b1.id, b2.id]);
    expect(experimentShareText('새 샴푸', 28, s)).toBe(
      "두피로그: '새 샴푸' 쓴 지 28일\n시작할 때보다 지성은 좋아졌어요\n- 지성: 보통 → 약간\n기록 3번으로 비교했어요.\n본 서비스에서 제공하는 정보는 일반적인 건강 정보이며, 의학적 진단이나 치료를 대체할 수 없습니다.",
    );
  });
});
