"""모델 확률 → 앱 리포트 화면에 보이는 값 (파이썬 참고 구현).

앱이 실제로 쓰는 코드는 app/src/domain/scalpDegree.ts, scalpType.ts, report.ts 이고,
이 파일은 비전 팀이 "이 확률이면 앱 화면에 무엇이 나오나"를 파이썬에서 바로 확인하려고 둔 같은 계산이다.
둘 다 shared/test-cases/screen_metrics.json을 통과해야 한다. 식 설명: docs/screen-metrics.md

    py -m app.screen_metrics probs.json     # {항목: [p0, p1, p2, p3]} 파일 → 화면 값 JSON
"""
from __future__ import annotations

import json
import math
import sys
from typing import Mapping, Sequence

from .logic import expected_value, grade_from_probs
from .model_base import confidence, validate_probs
from .scalp_type import ITEMS, basis, classify

# 앱 TYPE_ORDER와 같은 순서
TYPE_ORDER = ("seborrheic", "oily", "sensitive", "dandruff", "dry", "inflammatory", "hair_loss", "normal")
# 좋아짐·나빠짐을 판단하는 타입 (양호·탈모성은 정도만 보여준다)
COMPARE_TYPES = tuple(t for t in TYPE_ORDER if t not in ("hair_loss", "normal"))
DEGREE_LABEL = ("없음", "약간", "보통", "뚜렷")

# 타입별 정도를 만드는 증상 (AI Hub 표에서 그 타입만 '+'인 항목)
SOURCE = {
    "dry": "micro_keratin",
    "oily": "excess_sebum",
    "sensitive": "inter_follicular_erythema",
    "inflammatory": "follicular_pustule",
    "dandruff": "dandruff",
    "hair_loss": "hair_loss",
}


def _r6(v: float) -> float:
    # 앱의 Math.round(v * 1e6) / 1e6 과 같은 반올림 (.5 올림)
    return math.floor(v * 1e6 + 0.5) / 1e6


def type_degrees(expected: Mapping[str, float]) -> dict[str, float]:
    """증상 기대값(0~3) → 두피 타입 8종 정도(0~3)"""
    out = {t: _r6(expected[k]) for t, k in SOURCE.items() if k in expected}
    if "excess_sebum" in expected and "inter_follicular_erythema" in expected:
        out["seborrheic"] = _r6(min(expected["excess_sebum"], expected["inter_follicular_erythema"]))
    symptoms = [expected[k] for k in ITEMS if k in expected]
    if symptoms:
        out["normal"] = _r6(3 - max(symptoms))
    return out


def degree_level(score: float) -> int:
    """정도 → 0 없음 / 1 약간 / 2 보통 / 3 뚜렷. .5는 올린다 (파이썬 round()는 2.5→2라서 쓰지 않는다)"""
    return max(0, min(3, math.floor(score + 0.5)))


def describe_trust(quality: Mapping[str, float] | None, conf: float | None) -> dict[str, str]:
    """리포트의 '사진 상태'와 '판단 확신' 문구. 앱 report.ts describeTrust와 같다"""
    focus = quality.get("focus", 0.0) if quality else 0.0
    bright = quality.get("brightness", 0.5) if quality else 0.5
    sharp = "선명" if focus >= 0.5 else "조금 흐림" if focus >= 0.3 else "흐림"
    light = "어두움" if bright < 0.3 else "밝음" if bright > 0.8 else "밝기 적당"
    c = conf or 0.0
    conf_text = "높음" if c >= 0.6 else "보통" if c >= 0.4 else "낮음"
    score = (1 if focus >= 0.5 else 0.5 if focus >= 0.3 else 0) + (1 if light == "밝기 적당" else 0) + (1 if c >= 0.6 else 0.5 if c >= 0.4 else 0)
    level = "good" if score >= 2.5 else "fair" if score >= 1.5 else "low"
    return {"photo": f"{sharp} · {light}", "confidence": conf_text, "level": level}


def screen_values(raw_probs: Mapping[str, Sequence[float]]) -> dict:
    """모델 출력 6항목 × 확률 4개 → 리포트 화면 값 (사진 한 장 기준)"""
    probs = validate_probs(raw_probs)
    expected = {k: expected_value(p) for k, p in probs.items()}
    scalp = classify(expected)
    degrees = type_degrees(expected)
    return {
        "items": {k: {"probs": probs[k], "expected": expected[k], "grade": grade_from_probs(probs[k])} for k in ITEMS},
        "confidence": confidence(probs.values()),
        "scalp_type": scalp,
        "basis": basis(scalp, expected),
        "type_degrees": {t: degrees[t] for t in TYPE_ORDER},
        "type_levels": {t: degree_level(degrees[t]) for t in TYPE_ORDER},
    }


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: py -m app.screen_metrics probs.json")
    with open(sys.argv[1], encoding="utf-8") as f:
        out = screen_values(json.load(f))
    out["type_labels"] = {t: DEGREE_LABEL[v] for t, v in out["type_levels"].items()}
    print(json.dumps(out, ensure_ascii=False, indent=2))
