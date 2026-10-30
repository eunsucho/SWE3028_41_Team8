// 서버(pytest)와 같은 케이스 파일을 쓴다. 규칙을 바꾸면 shared/test-cases/judge.json부터 고친다.
import cases from '../../../../shared/test-cases/judge.json';
import { conditionMatch, expectedValue, judgeChange } from '../judge';

describe('expectedValue', () => {
  test.each(cases.expected_value)('$name', ({ probs, expected }) => {
    expect(expectedValue(probs)).toBeCloseTo(expected, 6);
  });

  it('rejects wrong length', () => {
    expect(() => expectedValue([0.5, 0.5])).toThrow();
  });
});

describe('judgeChange', () => {
  test.each(cases.judge_change)('$name', ({ baseline, current, threshold, expected }) => {
    expect(judgeChange(baseline, current, threshold)).toBe(expected);
  });
});

describe('conditionMatch', () => {
  test.each(cases.condition_match)('$name', ({ previous_washed_hours, current_washed_hours, expected }) => {
    expect(conditionMatch(previous_washed_hours, current_washed_hours)).toBe(expected);
  });
});
