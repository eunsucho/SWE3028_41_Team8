// 촬영 품질 검사 (서버 server/app/inference.py measure_quality를 그대로 옮김).
// 회색조로 줄인 사진에서 렌즈 시야(밝은 원)를 찾아 크롭하고, 초점·밝기·비네팅을 잰다.
import type { AnalysisResult } from '@/domain/items';

export const ANALYSIS_SIZE = 320; // 이 너비로 줄여서 계산
export const DARK_LEVEL = 25; // 이보다 어두운 픽셀은 렌즈 시야 밖
export const FOCUS_SCALE = 300; // 라플라시안 분산을 0~1로 바꾸는 기준 (실제 렌즈 사진으로 조정)
export const MIN_FOCUS = 0.15;
export const MIN_BRIGHTNESS = 0.15;
export const MAX_BRIGHTNESS = 0.92;
export const MAX_VIGNETTE = 0.85;
export const EDGE_MARGIN = 3; // 초점 계산에서 뺄 시야 테두리 두께(픽셀)

export type Quality = AnalysisResult['quality'];
export type Crop = NonNullable<AnalysisResult['crop']>;

/** gray: 0~255 회색조 (width×height), originalWidth: 원본 사진 너비 (크롭 좌표를 원본 기준으로) */
export function measureQuality(
  gray: ArrayLike<number>,
  width: number,
  height: number,
  originalWidth: number,
): { quality: Quality; crop: Crop | null } {
  let lit = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let sum = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const v = gray[y * width + x];
      if (v > DARK_LEVEL) {
        lit++;
        sum += v;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const vignette = 1 - lit / (width * height);
  if (lit === 0) return { quality: { focus: 0, brightness: 0, vignette: 1, passed: false, reason: 'brightness' }, crop: null };

  const scale = originalWidth / width;
  const crop: Crop = {
    x: Math.floor(minX * scale),
    y: Math.floor(minY * scale),
    width: Math.floor((maxX - minX + 1) * scale),
    height: Math.floor((maxY - minY + 1) * scale),
  };
  const brightness = sum / lit / 255;

  // 시야 안쪽의 라플라시안 분산 = 초점. 시야 테두리(밝음↔검정 경계)는 빼야 흐린 사진이 통과하지 않는다.
  // 줄일 때 경계가 번지므로 테두리에서 EDGE_MARGIN 픽셀 안쪽만 쓴다 (서버와 같은 규칙)
  let mask = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) mask[i] = gray[i] > DARK_LEVEL ? 1 : 0;
  for (let k = 0; k < EDGE_MARGIN; k++) {
    const e = new Uint8Array(mask);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (!mask[i]) continue;
        if ((y > 0 && !mask[i - width]) || (y < height - 1 && !mask[i + width]) || (x > 0 && !mask[i - 1]) || (x < width - 1 && !mask[i + 1])) e[i] = 0;
      }
    }
    mask = e;
  }
  let n = 0;
  let mean = 0;
  let m2 = 0;
  for (let y = minY + 1; y < maxY; y++) {
    for (let x = minX + 1; x < maxX; x++) {
      if (!mask[y * width + x]) continue;
      const lap =
        -4 * gray[y * width + x] + gray[(y - 1) * width + x] + gray[(y + 1) * width + x] + gray[y * width + x - 1] + gray[y * width + x + 1];
      n++;
      const d = lap - mean;
      mean += d / n;
      m2 += d * (lap - mean);
    }
  }
  const focus = n ? Math.min(1, m2 / n / FOCUS_SCALE) : 0;

  let reason: Quality['reason'] = null;
  if (brightness < MIN_BRIGHTNESS || brightness > MAX_BRIGHTNESS) reason = 'brightness';
  else if (focus < MIN_FOCUS) reason = 'focus';
  else if (vignette > MAX_VIGNETTE) reason = 'vignette';
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  return { quality: { focus: r3(focus), brightness: r3(brightness), vignette: r3(vignette), passed: reason === null, reason }, crop };
}

/** RGBA 바이트 → 회색조 (PIL 'L'과 같은 가중치) */
export function toGray(rgba: ArrayLike<number>, width: number, height: number): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    out[i] = (rgba[i * 4] * 299 + rgba[i * 4 + 1] * 587 + rgba[i * 4 + 2] * 114) / 1000;
  }
  return out;
}
