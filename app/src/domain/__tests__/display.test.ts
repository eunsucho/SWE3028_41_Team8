// 정도 → 화면 글자 매핑. shared/test-cases/display.json (인계 문서 docs/handoff.md의 표와 같은 값)
import cases from '../../../../shared/test-cases/display.json';
import type { ScalpType } from '../scalpType';
import { changeWord, deltaLabel, focusOf, symptomHeadline, symptomScore, todayHeadline, verdictOf, type SymptomScores } from '../symptoms';

test.each(cases.verdict)('판정 $degree → $text', ({ degree, text }) => expect(verdictOf(degree)).toBe(text));
test.each(cases.symptomScore)('점수 $degree → $score', ({ degree, score }) => expect(symptomScore(degree)).toBe(score));
test.each(cases.change)('변화 $before → $after', (c) => {
  expect(changeWord(c.before, c.after)).toEqual({ word: c.word, tone: c.tone });
  expect(deltaLabel(c.before, c.after)).toBe(c.delta);
});
test.each(cases.today)('오늘 한 줄: $name', (c) => {
  expect(todayHeadline(c.degrees as SymptomScores)).toEqual({ title: c.title, rest: c.rest });
});
test.each(cases.headline)('해보기 한 줄: $name', (c) => {
  expect(symptomHeadline(c.baseline as Partial<Record<ScalpType, number>>, c.current as Partial<Record<ScalpType, number>>, c.threshold)).toBe(c.text);
});
test.each(cases.focus)('주목 프리셋 $scalp_type', ({ scalp_type, focus }) => expect(focusOf(scalp_type as ScalpType)).toEqual(focus));
