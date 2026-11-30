// 유형별 점수 (cls_mtl infer.py의 linear 점수 + 기본점수 40점). 눈금은 domain/score.ts, 앱 화면과 같다.
//  1) 보정 확률(softmax(z·a + b)) → 기댓값 E = Σ k·p_k (0~3)
//  2) 0~100점 = 100 × (1 − E/3)  (높을수록 좋음)
//  3) 기본점수 40점: 최종 = 40 + 0.6 × 점수 = 100 − 20×E → 항목마다 40~100점
//     E = 0 → 100, 1 → 80, 2 → 60, 3 → 40 (모든 유형 같다)
// 등급은 점수와 별개로 유형별 경계(cuts, calib.json)로 센다.
import { linearScore, withBase } from '@/domain/score';
import type { LogitCalibration } from './tfliteIO';

export { BASE_SCORE, linearScore, MAX_SCORE, withBase } from '@/domain/score';

/** 등급 = E가 넘은 경계 수 (numpy.searchsorted 왼쪽: 경계와 같으면 넘지 않은 것) */
export function gradeOf(expected: number, cuts: readonly number[]): number {
  return cuts.filter((c) => c < expected).length;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

export type ItemScore = {
  key: string;
  /** 유형 이름 (calib.json) */
  name: string;
  expected: number;
  grade: number;
  /** 기본점수 없는 점수 (0~100) */
  rawScore: number;
  /** 기본점수 40점을 더한 점수 (40~100). 화면에 보여 줄 값 */
  score: number;
};

/** 항목별 기댓값 → 점수. itemOrder[i]와 calib.types[i]는 같은 유형 */
export function scoreItems(
  expected: Record<string, number>,
  itemOrder: readonly string[],
  calib: LogitCalibration & { types: readonly string[] },
): ItemScore[] {
  return itemOrder.map((key, i) => {
    const name = calib.types[i];
    const cuts = calib.per_type[name]?.cuts;
    if (!cuts) throw new Error(`missing cuts for ${name}`);
    const e = expected[key];
    const raw = linearScore(e);
    return { key, name, expected: e, grade: gradeOf(e, cuts), rawScore: round1(raw), score: round1(withBase(raw)) };
  });
}
