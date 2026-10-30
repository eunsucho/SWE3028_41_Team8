"""반복 촬영 흔들림 → 기준값 추천 계산"""
import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("repeatability", Path(__file__).resolve().parents[1] / "scripts" / "repeatability.py")
rep = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rep)


def test_세트_흔들림은_항목별_최대_빼기_최소():
    s = rep.spreads_for_set([{"dandruff": 1.0, "excess_sebum": 2.0}, {"dandruff": 1.3, "excess_sebum": 1.9}, {"dandruff": 0.9}])
    assert s == {"dandruff": 0.4, "excess_sebum": 0.1}


def test_사진이_한_장이면_흔들림을_못_잰다():
    assert rep.spreads_for_set([{"dandruff": 1.0}]) == {}


def test_추천값은_탈모를_빼고_95백분위():
    spreads = [{"dandruff": 0.1, "hair_loss": 2.0}, {"dandruff": 0.2}, {"dandruff": 0.3}, {"dandruff": 0.4}, {"dandruff": 1.0}]
    r = rep.recommend(spreads)
    assert r["samples"] == 5
    assert 0.4 < r["threshold"] <= 1.0
    assert r["per_item_p95"]["dandruff"] == r["threshold"]


def test_흔들림이_아주_작으면_바닥값():
    assert rep.recommend([{"dandruff": 0.0}, {"dandruff": 0.01}])["threshold"] == 0.1
