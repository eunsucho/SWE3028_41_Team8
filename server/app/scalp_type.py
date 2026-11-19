"""두피 타입 8종 판정 (AI Hub '한국인 두피 상태 이미지' 가이드라인 표).

표의 기호: '+' 해당 증상이 있음, '-' 없음, '+-' 있거나 없을 수 있음.
'있음' = 그 항목 기대값이 0.5 이상 (화면의 '약간' 이상과 같은 기준, docs/screen-metrics.md).

1) 표와 정확히 맞는 타입이 있으면 그 타입 (8종은 서로 겹치지 않는다)
2) 맞는 게 없으면 가장 가까운 타입: '+' 항목은 있으면 기대값만큼 더하고 없으면 1을 빼고,
   '-' 항목은 있으면 기대값만큼 뺀다. 동점이면 표의 순서.
앱(app/src/domain/scalpType.ts)과 같은 규칙이며 shared/test-cases/scalp_type.json으로 함께 검증한다.
"""
from __future__ import annotations

from typing import Mapping, Protocol

# v2: '있음'을 단계(가장 높은 확률) 대신 기대값 ≥ 0.5로
RULE_VERSION = "type-rules-v2-expected"
# 기대값이 이 이상이면 '있음'. 반올림(.5 올림)하면 1(약간) 이상인 값과 같다
PRESENT_MIN = 0.5

ITEMS = ("micro_keratin", "excess_sebum", "inter_follicular_erythema", "follicular_pustule", "dandruff", "hair_loss")

# 표의 행 순서 그대로 (동점일 때 앞이 우선)
RULE: dict[str, dict[str, str]] = {
    "normal":       dict(micro_keratin="-",  excess_sebum="-",  inter_follicular_erythema="-", follicular_pustule="-", dandruff="-",  hair_loss="-"),
    "dry":          dict(micro_keratin="+",  excess_sebum="-",  inter_follicular_erythema="-", follicular_pustule="-", dandruff="-",  hair_loss="-"),
    "oily":         dict(micro_keratin="-",  excess_sebum="+",  inter_follicular_erythema="-", follicular_pustule="-", dandruff="-",  hair_loss="-"),
    "sensitive":    dict(micro_keratin="+-", excess_sebum="-",  inter_follicular_erythema="+", follicular_pustule="-", dandruff="-",  hair_loss="-"),
    "seborrheic":   dict(micro_keratin="+-", excess_sebum="+",  inter_follicular_erythema="+", follicular_pustule="-", dandruff="+-", hair_loss="-"),
    "inflammatory": dict(micro_keratin="+-", excess_sebum="+-", inter_follicular_erythema="-", follicular_pustule="+", dandruff="+-", hair_loss="-"),
    "dandruff":     dict(micro_keratin="+-", excess_sebum="+-", inter_follicular_erythema="-", follicular_pustule="-", dandruff="+",  hair_loss="-"),
    "hair_loss":    dict(micro_keratin="-",  excess_sebum="-",  inter_follicular_erythema="-", follicular_pustule="-", dandruff="-",  hair_loss="+"),
}


class _Item(Protocol):
    expected: float


def is_present(expected: float | None) -> bool:
    return (expected or 0.0) >= PRESENT_MIN


def classify(expected: Mapping[str, float]) -> str:
    """expected: {항목: 기대값 0~3}. 없는 항목은 0."""
    def get(k: str) -> float:
        return expected.get(k, 0.0)

    present = {k: is_present(get(k)) for k in ITEMS}

    for t, row in RULE.items():
        if all((sign == "+" and present[k]) or (sign == "-" and not present[k]) or sign == "+-" for k, sign in row.items()):
            return t

    def score(row: dict[str, str]) -> float:
        s = 0.0
        for k, sign in row.items():
            e = get(k)
            if sign == "+":
                s += e if present[k] else -1.0
            elif sign == "-" and present[k]:
                s -= e
        return s

    return max(RULE, key=lambda t: (score(RULE[t]), -list(RULE).index(t)))


def scalp_type(items: Mapping[str, _Item]) -> str:
    """분석 결과 items(ItemResult)로 판정"""
    return classify({k: v.expected for k, v in items.items()})


def basis(type_: str, expected: Mapping[str, float]) -> list[str]:
    """이 타입으로 본 근거: 표에서 '+'인 항목 중 '있음'인 것 (항목 키, ITEMS 순서)"""
    return [k for k in ITEMS if RULE[type_][k] == "+" and is_present(expected.get(k))]
