// TFLite 모델 입력·출력 변환 (네이티브 없이 테스트할 수 있는 순수 함수만).
// 모델 약속: tools/model-convert/README.md, assets/models/ordinal_hairmix_int8dyn.json
import { DARK_LEVEL, type Crop } from './quality';

/** 모델 입력 크기 (학습 사진과 같은 640×480, 가로) */
export const MODEL_W = 640;
export const MODEL_H = 480;
/** 밝은 영역이 바운딩 박스를 채우는 비율. 원(렌즈 시야)이면 π/4 ≈ 0.785, 꽉 찬 사각형 사진이면 1 */
export const CIRCLE_FILL_MAX = 0.9;
/** 렌즈 원 가장자리의 어두운 띠·번짐을 피하려고 내접 사각형을 조금 줄인다 */
export const LENS_INSET = 0.95;

/** 회색조 사진에서 밝은 픽셀이 그 바운딩 박스를 얼마나 채우는지 (0~1) */
export function litFill(gray: ArrayLike<number>, width: number): number {
  const height = Math.floor(gray.length / width);
  let lit = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (gray[y * width + x] > DARK_LEVEL) {
        lit++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (lit === 0) return 0;
  return lit / ((maxX - minX + 1) * (maxY - minY + 1));
}

/**
 * 모델에 넣을 4:3 영역 (원본 픽셀 좌표).
 * - 렌즈 원이 보이면(fill < CIRCLE_FILL_MAX): 원 안에 들어가는 가장 큰 4:3 직사각형 (대각선 = 지름)
 * - 이미 두피만 찍힌 사각형 사진이면: 가운데의 가장 큰 4:3 영역
 */
export function modelCrop(crop: Crop, fill: number): Crop {
  const aspect = MODEL_W / MODEL_H;
  let w: number;
  let h: number;
  if (fill < CIRCLE_FILL_MAX) {
    const r = (Math.min(crop.width, crop.height) / 2) * LENS_INSET;
    // 대각선 2r, 비율 4:3 → 가로 0.8×2r, 세로 0.6×2r
    w = 1.6 * r;
    h = 1.2 * r;
  } else if (crop.width / crop.height > aspect) {
    h = crop.height;
    w = h * aspect;
  } else {
    w = crop.width;
    h = w / aspect;
  }
  const width = Math.max(1, Math.floor(w));
  const height = Math.max(1, Math.floor(h));
  return {
    x: Math.round(crop.x + (crop.width - width) / 2),
    y: Math.round(crop.y + (crop.height - height) / 2),
    width,
    height,
  };
}

/** RGBA 바이트(jpeg-js 출력) → 모델 입력 RGB 0~255 float32 (NHWC). 정규화는 모델 안에서 한다 */
export function rgbaToModelInput(rgba: ArrayLike<number>, pixels: number): Float32Array {
  const out = new Float32Array(pixels * 3);
  for (let i = 0; i < pixels; i++) {
    out[i * 3] = rgba[i * 4];
    out[i * 3 + 1] = rgba[i * 4 + 1];
    out[i * 3 + 2] = rgba[i * 4 + 2];
  }
  return out;
}

/** 모델 출력 [6×4] → {항목 키: 4단계 확률}. itemOrder는 모델 출력 순서 (앱 화면 순서 ITEM_ORDER와 다르다) */
export function outputToProbs(output: Float32Array, itemOrder: readonly string[], levels = 4): Record<string, number[]> {
  if (output.length !== itemOrder.length * levels) {
    throw new Error(`model output has ${output.length} values, expected ${itemOrder.length * levels}`);
  }
  const probs: Record<string, number[]> = {};
  itemOrder.forEach((key, i) => {
    probs[key] = Array.from(output.subarray(i * levels, (i + 1) * levels));
  });
  return probs;
}
