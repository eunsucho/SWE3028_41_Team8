// 두피 판정 (새 모델의 두피 헤드). 모델 출력 1은 두피 로짓이고, sigmoid ≥ 기준이면 두피 사진이다.
// 두피가 아니라고 나오면(초점이 안 맞거나 렌즈가 떠서 두피가 안 보이는 사진 포함) 다시 찍기를 권한다.
// 다만 사용자가 "이 사진으로 계속"을 고르면 그대로 분석한다 (skip).

/** 기준을 못 읽을 때의 기본값. 보통은 cls_mtl calib.json의 scalp_threshold(0.15)를 쓴다 */
export const SCALP_THRESHOLD = 0.15;

export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

/**
 * 두피 사진으로 볼 수 있나.
 * - 확률을 모르면(모델이 두피 값을 안 내면) 막지 않는다 (true)
 * - skip = 사용자가 "이 사진으로 계속"을 골랐다 (true)
 * - 확률이 기준 이상이면 두피 (같으면 두피)
 */
export function isScalp(prob: number | null | undefined, threshold = SCALP_THRESHOLD, skip = false): boolean {
  if (skip || prob == null || Number.isNaN(prob)) return true;
  return prob >= threshold;
}
