"""두피 타입 8종 판정: 앱과 같은 케이스 파일(shared/test-cases/scalp_type.json)로 검증"""
import json
from pathlib import Path

import pytest

from app.scalp_type import RULE, classify

CASES = json.loads((Path(__file__).resolve().parents[2] / "shared" / "test-cases" / "scalp_type.json").read_text(encoding="utf-8"))


def test_규칙표가_공유_파일과_같다():
    assert RULE == CASES["_rule"]


@pytest.mark.parametrize("case", CASES["cases"], ids=[c["name"] for c in CASES["cases"]])
def test_판정(case):
    levels = {k: (v[0], v[1]) for k, v in case["items"].items()}
    assert classify(levels) == case["expected"]


def test_8종_모두_나올_수_있다():
    assert {c["expected"] for c in CASES["cases"]} == set(RULE)
