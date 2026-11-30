// 모델 성능 실험용 통계 (네이티브 없이 테스트할 수 있는 순수 함수)

export type Stats = { n: number; mean: number; median: number; std: number; min: number; max: number; p95: number };

/** 값 목록의 평균·중앙값·표준편차(표본)·최소·최대·p95. 비었으면 null */
export function summarize(values: readonly number[]): Stats | null {
  const n = values.length;
  if (n === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mean = sorted.reduce((s, v) => s + v, 0) / n;
  const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const std = n > 1 ? Math.sqrt(sorted.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1)) : 0;
  // 가장 가까운 순위(nearest-rank) p95
  const p95 = sorted[Math.min(n - 1, Math.ceil(0.95 * n) - 1)];
  return { n, mean, median, std, min: sorted[0], max: sorted[n - 1], p95 };
}

/** 같은 입력을 여러 번 넣었을 때 출력이 얼마나 흔들리는지 (두 확률 벡터의 최대 절대차) */
export function maxAbsDiff(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let m = 0;
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) m = Math.max(m, Math.abs((a[i] ?? NaN) - (b[i] ?? NaN)));
  return m;
}
