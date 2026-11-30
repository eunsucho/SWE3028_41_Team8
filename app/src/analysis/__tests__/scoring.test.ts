import { BASE_SCORE, gradeOf, linearScore, scoreItems, withBase } from '../scoring';

const cuts = [0.35, 1.175, 1.875]; // 미세각질 (calib.json)

describe('linearScore', () => {
  it('E=0 → 100, 1.5 → 50, 3 → 0, 범위 밖은 끝값', () => {
    expect(linearScore(0)).toBe(100);
    expect(linearScore(1.5)).toBe(50);
    expect(linearScore(3)).toBe(0);
    expect(linearScore(-1)).toBe(100);
    expect(linearScore(4)).toBe(0);
  });
});

describe('최종 점수 (기본점수 40점): E 0/1/2/3 → 100/80/60/40', () => {
  it.each([[0, 100], [1, 80], [2, 60], [3, 40]])('E=%d → %d점', (e, want) => {
    expect(withBase(linearScore(e))).toBeCloseTo(want, 6);
  });
});

describe('withBase (기본점수 40점)', () => {
  it('0~100점이 40~100점으로', () => {
    expect(withBase(0)).toBe(BASE_SCORE);
    expect(withBase(100)).toBe(100);
    expect(withBase(50)).toBe(70);
  });
});

describe('gradeOf', () => {
  it('경계와 같으면 넘지 않은 것, 넘으면 다음 등급', () => {
    expect(gradeOf(0.35, cuts)).toBe(0);
    expect(gradeOf(0.351, cuts)).toBe(1);
    expect(gradeOf(3, cuts)).toBe(3);
  });
});

describe('scoreItems', () => {
  const calib = { types: ['A', 'B'], per_type: { A: { a: [], b: [], cuts }, B: { a: [], b: [], cuts: [0.3, 0.9, 2.5] } } };
  it('항목마다 40~100점', () => {
    const r = scoreItems({ x: 0, y: 3 }, ['x', 'y'], calib);
    expect(r[0].score).toBe(100);
    expect(r[1].score).toBe(40);
    expect(r[1].grade).toBe(3);
  });
  it('점수는 유형과 상관없이 E로만 정해진다 (E=1 → 80, E=2 → 60)', () => {
    expect(scoreItems({ x: 1, y: 1 }, ['x', 'y'], calib).map((s) => s.score)).toEqual([80, 80]);
    expect(scoreItems({ x: 2, y: 2 }, ['x', 'y'], calib).map((s) => s.score)).toEqual([60, 60]);
  });
  it('등급은 유형별 경계로 센다 (같은 E=1이라도 경계가 다르면 다를 수 있다)', () => {
    const r = scoreItems({ x: 1, y: 1 }, ['x', 'y'], calib);
    expect([r[0].grade, r[1].grade]).toEqual([1, 2]);
  });
  it('보정 경계가 없으면 던진다', () => {
    expect(() => scoreItems({ x: 1 }, ['x'], { types: ['Z'], per_type: {} })).toThrow('missing cuts');
  });
});
