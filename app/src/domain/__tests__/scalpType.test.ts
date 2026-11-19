// 서버(pytest)와 같은 케이스 파일. 규칙을 바꾸면 shared/test-cases/scalp_type.json부터 고친다.
import cases from '../../../../shared/test-cases/scalp_type.json';
import type { ItemKey } from '../items';
import { classifyScalpType, SCALP_TYPE_RULE, scalpTypeBasis } from '../scalpType';

describe('두피 타입 8종 (AI Hub 표)', () => {
  it('규칙표가 공유 파일과 같다', () => {
    expect(SCALP_TYPE_RULE).toEqual(cases._rule);
  });

  test.each(cases.cases)('$name', ({ items, expected }) => {
    expect(classifyScalpType(items as Partial<Record<ItemKey, number>>)).toBe(expected);
  });

  it('근거는 표에서 + 인 항목 중 기대값 0.5 이상인 것', () => {
    const items = {
      excess_sebum: { probs: [0, 1, 0, 0], expected: 1.3, grade: 1, reference_only: false },
      inter_follicular_erythema: { probs: [0.5, 0.5, 0, 0], expected: 0.5, grade: 0, reference_only: false },
      dandruff: { probs: [0, 1, 0, 0], expected: 1, grade: 1, reference_only: false },
    };
    expect(scalpTypeBasis('seborrheic', items)).toEqual(['피지과다', '모낭사이홍반']);
    expect(scalpTypeBasis('normal', items)).toEqual([]);
    expect(scalpTypeBasis('sensitive', { ...items, inter_follicular_erythema: { ...items.inter_follicular_erythema, expected: 0.49 } })).toEqual([]);
  });
});
