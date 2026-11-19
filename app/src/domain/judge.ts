// 서버 app/logic.py와 같은 규칙. 둘 다 shared/test-cases/judge.json으로 검증한다.
import type { Change } from './items';

export const LEVELS = 4;
export const CONDITION_TOLERANCE_HOURS = 6;
/** 좋아짐·나빠짐 흔들림 기준 (임시값). 앱의 모든 비교가 이 값을 쓴다. 서버 app/logic.py, shared/test-cases/judge.json과 같아야 한다 */
export const CHANGE_THRESHOLD = 0.3;
const EPS = 1e-9;

/** 4단계 확률의 가중 평균 (0~3). 등급보다 작은 변화를 보기 위해 쓴다. */
export function expectedValue(probs: readonly number[]): number {
  if (probs.length !== LEVELS) throw new Error(`probs must have ${LEVELS} values, got ${probs.length}`);
  const v = probs.reduce((sum, p, level) => sum + level * p, 0);
  return Math.round(v * 1e6) / 1e6;
}

/** 심각도가 낮아지면 좋아짐. 흔들림 기준값과 같거나 작은 변화는 그대로. */
export function judgeChange(baseline: number, current: number, threshold: number): Change {
  const diff = current - baseline;
  if (diff < -threshold - EPS) return 'improved';
  if (diff > threshold + EPS) return 'worsened';
  return 'same';
}

/** 감은 지 지난 시간이 비슷해야 비교가 의미 있다. 한쪽이라도 기록이 없으면 false. */
export function conditionMatch(previous: number | null, current: number | null): boolean {
  if (previous == null || current == null) return false;
  return Math.abs(previous - current) <= CONDITION_TOLERANCE_HOURS + EPS;
}
