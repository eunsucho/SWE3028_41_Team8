"""비전팀 모델 ordinal_hairmix 서버 분석기.

자르기 규칙은 앱과 같은 케이스 파일(shared/test-cases/model_crop.json)로 검증한다 (torch 필요 없음).
실제 모델 실행은 torch·timm과 가중치(vision/weights/ordinal_hairmix.pt)가 있을 때만 돈다.
"""
import io
import json
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

from app.model_base import validate_probs
from app.schemas import ITEM_KEYS
from vision.ordinal_hairmix import CIRCLE_FILL_MAX, DEFAULT_WEIGHTS, LENS_INSET, MODEL_VERSION, lit_fill, model_crop

from .conftest import scalp_like_jpeg

ROOT = Path(__file__).resolve().parents[2]
CASES = json.loads((ROOT / "shared" / "test-cases" / "model_crop.json").read_text(encoding="utf-8"))
# 앱이 쓰는 모델 설명 (지금은 INT8 양자화본. 서버는 같은 모델의 원본 .pt를 돌린다)
APP_META = json.loads((ROOT / "app" / "assets" / "models" / "ordinal_hairmix_int8dyn.json").read_text(encoding="utf-8"))


def test_기준값이_케이스_파일과_같다():
    assert CIRCLE_FILL_MAX == CASES["circle_fill_max"]
    assert LENS_INSET == CASES["lens_inset"]


@pytest.mark.parametrize("case", CASES["cases"], ids=lambda c: c["name"])
def test_모델_입력_자르기(case):
    assert model_crop(case["crop"], case["fill"]) == case["expected"]


def test_채움_비율_원과_사각형():
    yy, xx = np.mgrid[:400, :400]
    circle = np.where((xx - 200) ** 2 + (yy - 200) ** 2 <= 200**2, 180, 0).astype(np.uint8)
    fill = lit_fill(Image.fromarray(circle).convert("RGB"))
    assert 0.75 < fill < CIRCLE_FILL_MAX
    assert lit_fill(Image.new("RGB", (640, 480), (150, 120, 110))) == 1.0


def test_앱과_같은_모델_버전_출력_순서():
    # 앱 버전 = 서버 버전 + 양자화 꼬리표 (예: -int8dyn). 같은 체크포인트에서 나왔는지 확인
    assert APP_META["model_version"].startswith(MODEL_VERSION)
    pytest.importorskip("torch")
    pytest.importorskip("timm")
    from vision.ordinal_hairmix_net import OUTPUT_ORDER

    assert OUTPUT_ORDER == APP_META["output"]["item_order"]
    assert sorted(OUTPUT_ORDER) == sorted(ITEM_KEYS)


@pytest.fixture(scope="module")
def analyzer():
    pytest.importorskip("torch")
    pytest.importorskip("timm")
    if not DEFAULT_WEIGHTS.exists():
        pytest.skip(f"가중치 없음: {DEFAULT_WEIGHTS}")
    from vision.ordinal_hairmix import OrdinalHairmix

    return OrdinalHairmix()


def test_실제_모델_약속(analyzer):
    out = analyzer.analyze(scalp_like_jpeg(seed=3))
    r = out.result
    assert r.status == "ok", r.quality
    assert r.model_version == MODEL_VERSION
    assert set(r.items) == set(ITEM_KEYS)
    for item in r.items.values():
        assert len(item.probs) == 4 and abs(sum(item.probs) - 1) < 1e-3


def test_같은_사진_같은_결과(analyzer):
    img = Image.open(io.BytesIO(scalp_like_jpeg(seed=5))).convert("RGB")
    a = validate_probs(analyzer.predict_probs(img))
    b = validate_probs(analyzer.predict_probs(img))
    assert a == b
