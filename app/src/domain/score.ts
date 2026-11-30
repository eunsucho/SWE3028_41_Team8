// 점수 눈금: 두피 정도(0~3, 기댓값 E)를 40~100점으로 (높을수록 좋음). cls_mtl infer.py의 linear 점수 + 기본점수 40점.
//   0~100점 = 100 × (1 − E/3),  최종 = 40 + 0.6 × 점수 = 100 − 20×E   →  E 0 / 1 / 2 / 3 = 100 / 80 / 60 / 40
// 앱 화면(그래프·점수 차이)과 성능 실험(analysis/scoring.ts)이 같은 눈금을 쓴다.

/** 기본점수. 가장 나쁜 경우도 이 점수부터 시작한다 */
export const BASE_SCORE = 40;
export const MAX_SCORE = 100;
/** 정도 1이 올라갈 때 떨어지는 점수 */
export const SCORE_PER_DEGREE = (MAX_SCORE - BASE_SCORE) / 3;

/** 기댓값 E(0~3) → 0~100점 (높을수록 좋음, 기본점수 없음). 범위 밖 E는 끝값 */
export function linearScore(expected: number): number {
  return Math.min(100, Math.max(0, 100 * (1 - expected / 3)));
}

/** 0~100점 → 기본점수를 더한 40~100점 */
export function withBase(score: number): number {
  return BASE_SCORE + ((MAX_SCORE - BASE_SCORE) / 100) * score;
}

/** 화면에 보이는 점수 (정수, 40~100, 높을수록 좋음) */
export function healthScore(degree: number): number {
  return Math.round(withBase(linearScore(degree)));
}
