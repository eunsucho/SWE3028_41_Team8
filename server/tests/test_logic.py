"""공용 판정 규칙 테스트. 케이스는 shared/test-cases/judge.json에서 읽는다 (앱 Jest와 같은 파일)."""
import json
from pathlib import Path

import pytest

from app.logic import condition_match, expected_value, grade_from_probs, judge_change

CASES = json.loads(
    (Path(__file__).resolve().parents[2] / "shared" / "test-cases" / "judge.json").read_text(encoding="utf-8")
)


@pytest.mark.parametrize("case", CASES["expected_value"], ids=lambda c: c["name"])
def test_expected_value(case):
    assert expected_value(case["probs"]) == pytest.approx(case["expected"])


@pytest.mark.parametrize("case", CASES["judge_change"], ids=lambda c: c["name"])
def test_judge_change(case):
    assert judge_change(case["baseline"], case["current"], case["threshold"]) == case["expected"]


@pytest.mark.parametrize("case", CASES["condition_match"], ids=lambda c: c["name"])
def test_condition_match(case):
    assert condition_match(case["previous_washed_hours"], case["current_washed_hours"]) is case["expected"]


def test_grade_is_most_likely_level():
    assert grade_from_probs([0.1, 0.2, 0.6, 0.1]) == 2


def test_expected_value_rejects_wrong_length():
    with pytest.raises(ValueError):
        expected_value([0.5, 0.5])
