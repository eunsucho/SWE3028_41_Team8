// 모델 확률 → 리포트 화면 값. 서버 파이썬 참고 구현(server/app/screen_metrics.py)과 같은 케이스 파일을 쓴다.
// 식을 바꾸면 shared/test-cases/screen_metrics.json과 docs/screen-metrics.md를 같이 고친다.
import cases from '../../../../shared/test-cases/screen_metrics.json';
import judgeCases from '../../../../shared/test-cases/judge.json';
import { buildResult } from '../../analysis/result';
import { CHANGE_THRESHOLD } from '../judge';
import { describeTrust } from '../report';
import { degreeLevel, RECORD_THRESHOLD, TYPE_ORDER, typeDegrees } from '../scalpDegree';
import { scalpTypeBasisKeys } from '../scalpType';
import { DEFAULT_THRESHOLD } from '../experiment';
import { CHANGE_THRESHOLD as COMPARE_THRESHOLD } from '../../analysis/compare';

const quality = { focus: 0.6, brightness: 0.5, vignette: 0.2, passed: true, reason: null };

describe('정도 → 없음·약간·보통·뚜렷 (.5는 올림)', () => {
  test.each(cases.degree_level)('$score → $expected', ({ score, expected }) => {
    expect(degreeLevel(score)).toBe(expected);
  });
});

describe('확률 → 리포트 화면 값', () => {
  test.each(cases.analysis)('$name', ({ probs, expected }) => {
    const r = buildResult(probs, quality, null, 'test', 0);
    for (const [k, want] of Object.entries(expected.items)) {
      const got = r.items![k];
      got.probs.forEach((p, i) => expect(p).toBeCloseTo(want.probs[i], 6));
      expect(got.expected).toBeCloseTo(want.expected, 6);
      expect(got.grade).toBe(want.grade);
    }
    expect(r.confidence).toBeCloseTo(expected.confidence, 6);
    expect(r.scalp_type).toBe(expected.scalp_type);
    expect(scalpTypeBasisKeys(r.scalp_type!, r.items)).toEqual(expected.basis);

    const d = typeDegrees(r.items);
    for (const t of TYPE_ORDER) {
      const want = expected.type_degrees[t as keyof typeof expected.type_degrees];
      expect(d[t]).toBeCloseTo(want, 6);
      expect(degreeLevel(d[t]!)).toBe(expected.type_levels[t as keyof typeof expected.type_levels]);
    }
  });
});

describe('사진 상태·판단 확신 문구', () => {
  test.each(cases.trust)('$name', ({ quality: q, confidence, expected }) => {
    expect(describeTrust(q, confidence)).toEqual(expected);
  });
});

describe('흔들림 기준은 한 값', () => {
  it('앱의 모든 비교와 공유 케이스가 같은 기준을 쓴다', () => {
    expect([RECORD_THRESHOLD, DEFAULT_THRESHOLD, COMPARE_THRESHOLD]).toEqual([CHANGE_THRESHOLD, CHANGE_THRESHOLD, CHANGE_THRESHOLD]);
    for (const c of judgeCases.judge_change) expect(c.threshold).toBe(CHANGE_THRESHOLD);
  });
});
