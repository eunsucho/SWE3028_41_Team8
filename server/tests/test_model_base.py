"""비전 팀 모델이 끼워질 자리(ProbabilityModel)의 약속을 확인한다."""
import io

import numpy as np
import pytest
from PIL import Image

from app.inference import MockAnalyzer
from app.model_base import ModelContractError, ProbabilityModel, heatmap_png, load_analyzer, validate_probs
from app.schemas import ITEM_KEYS

from .conftest import dark_jpeg, scalp_like_jpeg


class FixedModel(ProbabilityModel):
    model_version = "fixed-1"

    def __init__(self, probs=None, heat=True):
        self.probs = probs or {k: [0.1, 0.6, 0.2, 0.1] for k in ITEM_KEYS}
        self.heat = heat
        self.seen_size = None

    def predict_probs(self, crop):
        self.seen_size = crop.size
        return self.probs

    def predict_heatmaps(self, crop, probs):
        return {"excess_sebum": np.ones((8, 8)) * 0.5} if self.heat else {}


def test_predict만_구현하면_결과_형식이_완성된다():
    m = FixedModel()
    out = m.analyze(scalp_like_jpeg())
    r = out.result
    assert r.status == "ok"
    assert r.model_version == "fixed-1"
    assert set(r.items) == set(ITEM_KEYS)
    assert r.items["excess_sebum"].expected == pytest.approx(1.3)
    assert r.items["excess_sebum"].grade == 1
    assert r.items["hair_loss"].reference_only is True
    assert r.scalp_type is not None
    assert 0 <= r.confidence <= 1


def test_모델은_크롭된_영역만_받는다():
    m = FixedModel()
    out = m.analyze(scalp_like_jpeg())
    crop = out.result.crop
    assert m.seen_size == (crop.width, crop.height)
    assert crop.width < 640  # 검은 테두리는 잘려 나간다


def test_히트맵은_크롭_크기의_PNG로_저장된다():
    out = FixedModel().analyze(scalp_like_jpeg())
    png = Image.open(io.BytesIO(out.heatmaps["excess_sebum"]))
    assert png.mode == "RGBA"
    assert png.size == (out.result.crop.width, out.result.crop.height)


def test_어두운_사진은_모델을_부르지_않고_quality_low():
    m = FixedModel()
    out = m.analyze(dark_jpeg())
    assert out.result.status == "quality_low"
    assert m.seen_size is None


def test_항목이_빠지면_바로_알려준다():
    probs = {k: [0.25] * 4 for k in ITEM_KEYS if k != "dandruff"}
    with pytest.raises(ModelContractError, match="dandruff"):
        validate_probs(probs)


def test_확률_합이_1이_아니면_거부():
    probs = {k: [0.25] * 4 for k in ITEM_KEYS}
    probs["dandruff"] = [0.5, 0.5, 0.5, 0.5]
    with pytest.raises(ModelContractError, match="sum"):
        validate_probs(probs)


def test_반올림_오차는_합_1로_맞춘다():
    probs = {k: [0.333333, 0.333333, 0.333334, 0.0] for k in ITEM_KEYS}
    out = validate_probs(probs)
    assert all(sum(p) == pytest.approx(1, abs=1e-9) for p in out.values())


def test_히트맵은_2차원이어야_한다():
    with pytest.raises(ModelContractError):
        heatmap_png(np.zeros((4, 4, 3)), 10, 10)


def test_환경변수_문자열로_분석기를_고른다():
    assert isinstance(load_analyzer("app.inference:MockAnalyzer"), MockAnalyzer)
    with pytest.raises(ValueError):
        load_analyzer("app.inference")
