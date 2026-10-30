/**
 * 카메라가 지원하는 사진 크기 중 가장 선명한 것.
 * iOS는 'Photo'(최대 해상도 사진 프리셋) 같은 이름, 안드로이드는 '4032x3024' 같은 크기를 준다.
 */
export function pickLargestPictureSize(sizes: string[]): string | undefined {
  if (sizes.includes('Photo')) return 'Photo';
  let best: string | undefined;
  let bestArea = 0;
  for (const s of sizes) {
    const m = /^(\d+)x(\d+)$/.exec(s);
    if (!m) continue;
    const area = Number(m[1]) * Number(m[2]);
    if (area > bestArea) {
      bestArea = area;
      best = s;
    }
  }
  return best;
}
