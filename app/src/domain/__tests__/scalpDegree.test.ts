import type { AnalysisResult } from '../items';
import { COMPARE_TYPES, degreeLevel, typeChanges, typeDegrees, typeRows } from '../scalpDegree';

function result(expected: Partial<Record<string, number>>, scalp_type: AnalysisResult['scalp_type'] = null): AnalysisResult {
  const items: NonNullable<AnalysisResult['items']> = {};
  for (const [k, e] of Object.entries(expected)) {
    items[k] = { probs: [1, 0, 0, 0], expected: e!, grade: Math.round(e!), reference_only: k === 'hair_loss' };
  }
  return { status: 'ok', model_version: 't', rule_version: 't', latency_ms: 0, quality: null as never, items, scalp_type };
}

const all = { micro_keratin: 0.2, excess_sebum: 2.1, inter_follicular_erythema: 1.4, follicular_pustule: 0, dandruff: 0.9, hair_loss: 0.3 };

describe('typeDegrees (6가지 증상 → 8가지 타입 정도)', () => {
  it('타입마다 표에서 그 타입만 "+"인 증상의 정도', () => {
    const d = typeDegrees(result(all).items);
    expect(d).toMatchObject({ dry: 0.2, oily: 2.1, sensitive: 1.4, inflammatory: 0, dandruff: 0.9, hair_loss: 0.3 });
  });
  it('지루성 = 피지와 홍반 중 낮은 쪽 (함께 있어야 지루성)', () => {
    expect(typeDegrees(result(all).items).seborrheic).toBe(1.4);
  });
  it('양호 = 3 - 가장 심한 증상 (탈모는 참고라 뺌)', () => {
    expect(typeDegrees(result(all).items).normal).toBeCloseTo(0.9, 6);
    expect(typeDegrees(result({ excess_sebum: 0, hair_loss: 3 }).items).normal).toBe(3);
  });
  it('결과가 없으면 빈 값', () => {
    expect(typeDegrees(undefined)).toEqual({});
  });
});

describe('typeRows (리포트 8줄)', () => {
  it('대표 타입 → 정도 높은 순 → 탈모성(참고) → 양호', () => {
    const rows = typeRows(result(all, 'seborrheic'));
    expect(rows.map((r) => r.type)).toEqual(['seborrheic', 'oily', 'sensitive', 'dandruff', 'dry', 'inflammatory', 'hair_loss', 'normal']);
    expect(rows[0]).toMatchObject({ main: true, level: 1 });
    expect(rows.find((r) => r.type === 'hair_loss')!.reference).toBe(true);
  });
  it('정도 → 없음·약간·보통·뚜렷 단계', () => {
    expect([0.4, 0.6, 1.6, 2.6].map(degreeLevel)).toEqual([0, 1, 2, 3]);
  });
});

describe('typeChanges (직전 기록과 타입별 비교)', () => {
  it('정도가 0.3보다 많이 내려가면 좋아짐, 양호·탈모성은 비교하지 않음', () => {
    const before = result({ ...all, excess_sebum: 2.5 });
    const after = result({ ...all, excess_sebum: 1.0, dandruff: 1.5 });
    const c = typeChanges(after, before);
    expect(c.oily).toBe('improved');
    expect(c.dandruff).toBe('worsened');
    expect(c.sensitive).toBe('same');
    expect(Object.keys(c).sort()).toEqual([...COMPARE_TYPES].sort());
  });
  it('직전 결과가 없으면 비교 없음', () => {
    expect(typeChanges(result(all), null)).toEqual({});
  });
});
