"""모델 출력 해석 규칙. 앱의 src/domain/judge.ts와 같은 규칙이며, 둘 다 shared/test-cases/judge.json으로 검증한다."""
from __future__ import annotations

from typing import Literal, Sequence

Change = Literal["improved", "worsened", "same"]

LEVELS = 4  # 0 정상, 1 경미, 2 중등도, 3 중증
CONDITION_TOLERANCE_HOURS = 6
# 좋아짐·나빠짐 흔들림 기준 (임시값). 앱 app/src/domain/judge.ts, shared/test-cases/judge.json과 같아야 한다
CHANGE_THRESHOLD = 0.3
_EPS = 1e-9


def expected_value(probs: Sequence[float]) -> float:
    """4단계 확률의 가중 평균. 등급보다 작은 변화를 보기 위해 쓴다."""
    if len(probs) != LEVELS:
        raise ValueError(f"probs must have {LEVELS} values, got {len(probs)}")
    return round(sum(level * p for level, p in enumerate(probs)), 6)


def grade_from_probs(probs: Sequence[float]) -> int:
    """가장 높은 확률의 단계. 동점이면 낮은 단계. 기록용이고 화면 계산에는 쓰지 않는다 (docs/screen-metrics.md)"""
    return max(range(len(probs)), key=lambda i: probs[i])


def judge_change(baseline: float, current: float, threshold: float) -> Change:
    """심각도가 낮아지면 좋아짐. 흔들림 기준값과 같거나 작은 변화는 그대로로 본다."""
    diff = current - baseline
    if diff < -threshold - _EPS:
        return "improved"
    if diff > threshold + _EPS:
        return "worsened"
    return "same"


def condition_match(previous_washed_hours: float | None, current_washed_hours: float | None) -> bool:
    """감은 지 지난 시간이 비슷해야 피지 비교가 의미 있다. 한쪽이라도 기록이 없으면 판단할 수 없어 False."""
    if previous_washed_hours is None or current_washed_hours is None:
        return False
    return abs(previous_washed_hours - current_washed_hours) <= CONDITION_TOLERANCE_HOURS + _EPS
