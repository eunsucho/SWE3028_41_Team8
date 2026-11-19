"""모델 확률 → 리포트 화면 값: 앱 Jest와 같은 케이스 파일(shared/test-cases/screen_metrics.json)로 검증"""
import json
from pathlib import Path

import pytest

from app.logic import CHANGE_THRESHOLD
from app.screen_metrics import degree_level, describe_trust, screen_values
from app.settings import Settings

SHARED = Path(__file__).resolve().parents[2] / "shared" / "test-cases"
CASES = json.loads((SHARED / "screen_metrics.json").read_text(encoding="utf-8"))
JUDGE = json.loads((SHARED / "judge.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", CASES["degree_level"], ids=lambda c: str(c["score"]))
def test_정도_단계(case):
    assert degree_level(case["score"]) == case["expected"]


@pytest.mark.parametrize("case", CASES["analysis"], ids=lambda c: c["name"])
def test_확률에서_화면_값(case):
    got = screen_values(case["probs"])
    want = case["expected"]
    for k, w in want["items"].items():
        assert got["items"][k]["probs"] == pytest.approx(w["probs"], abs=1e-6)
        assert got["items"][k]["expected"] == pytest.approx(w["expected"], abs=1e-6)
        assert got["items"][k]["grade"] == w["grade"]
    assert got["confidence"] == pytest.approx(want["confidence"], abs=1e-6)
    assert got["scalp_type"] == want["scalp_type"]
    assert got["basis"] == want["basis"]
    assert got["type_degrees"] == pytest.approx(want["type_degrees"], abs=1e-6)
    assert got["type_levels"] == want["type_levels"]


@pytest.mark.parametrize("case", CASES["trust"], ids=lambda c: c["name"])
def test_사진_상태_판단_확신(case):
    assert describe_trust(case["quality"], case["confidence"]) == case["expected"]


def test_흔들림_기준은_한_값():
    assert Settings().change_threshold == CHANGE_THRESHOLD
    assert all(c["threshold"] == CHANGE_THRESHOLD for c in JUDGE["judge_change"])
