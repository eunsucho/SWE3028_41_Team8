"""비전팀 모델 ordinal_hairmix (PyTorch 원본 .pt)를 서버에서 돌린다. 폰 분석(TFLite)과 같은 모델·같은 자르기.

    ANALYZER=vision.ordinal_hairmix:OrdinalHairmix
    가중치: vision/weights/ordinal_hairmix.pt (Git에 안 올림) 또는 ORDINAL_HAIRMIX_WEIGHTS=경로
    라이브러리: pip install -r requirements-model.txt (torch, timm)

torch는 분석기를 만들 때만 불러온다. 그래서 자르기 함수(model_crop 등)는 torch 없이도 테스트된다.
"""
from __future__ import annotations

import math
import os
from pathlib import Path
from typing import TypedDict

import numpy as np
from PIL import Image

from app.inference import DARK_LEVEL
from app.model_base import ProbabilityModel

# 원본(.pt) 버전. 앱 모델(app/assets/models/*.json)은 여기에 양자화 꼬리표를 붙인다 (예: -int8dyn)
# 서버는 원본 FP32라 앱(INT8)과 확률이 조금 다를 수 있다 (합성 입력에서 기대값 차이 ≤ 0.02)
MODEL_VERSION = "ordinal-hairmix-pvtv2b0-e11"
DEFAULT_WEIGHTS = Path(__file__).resolve().parent / "weights" / "ordinal_hairmix.pt"
# 아래 두 값과 model_crop 규칙은 앱 app/src/analysis/tfliteIO.ts와 같다 (shared/test-cases/model_crop.json)
CIRCLE_FILL_MAX = 0.9   # 밝은 영역이 박스를 채우는 비율. 원이면 π/4 ≈ 0.785, 사각형 사진이면 1
LENS_INSET = 0.95       # 렌즈 가장자리 어두운 띠·번짐을 피하려고 내접 사각형을 조금 줄인다
FILL_SAMPLE = 160       # 채움 비율은 이 크기로 줄여서 잰다
MODEL_W, MODEL_H = 640, 480


class Box(TypedDict):
    x: int
    y: int
    width: int
    height: int


def _round_half_up(v: float) -> int:
    """JS Math.round와 같은 반올림 (파이썬 round는 .5를 짝수로 보낸다)"""
    return math.floor(v + 0.5)


def lit_fill(crop: Image.Image) -> float:
    """렌즈 바운딩 박스(crop) 안에서 밝은 픽셀 비율. 원이면 약 0.785, 사각형 사진이면 1"""
    w, h = crop.size
    s = FILL_SAMPLE / max(w, h)
    small = crop.convert("L").resize((max(1, round(w * s)), max(1, round(h * s))))
    return float((np.asarray(small) > DARK_LEVEL).mean())


def model_crop(crop: Box, fill: float) -> Box:
    """모델에 넣을 4:3 영역. 렌즈 원이면 원 안의 가장 큰 4:3 (대각선 = 지름×LENS_INSET), 사각형 사진이면 가운데 4:3"""
    aspect = MODEL_W / MODEL_H
    if fill < CIRCLE_FILL_MAX:
        r = min(crop["width"], crop["height"]) / 2 * LENS_INSET
        w, h = 1.6 * r, 1.2 * r  # 대각선 2r, 4:3 → 가로 0.8×2r, 세로 0.6×2r
    elif crop["width"] / crop["height"] > aspect:
        h = crop["height"]
        w = h * aspect
    else:
        w = crop["width"]
        h = w / aspect
    width, height = max(1, math.floor(w)), max(1, math.floor(h))
    return Box(
        x=_round_half_up(crop["x"] + (crop["width"] - width) / 2),
        y=_round_half_up(crop["y"] + (crop["height"] - height) / 2),
        width=width,
        height=height,
    )


class OrdinalHairmix(ProbabilityModel):
    model_version = MODEL_VERSION

    def __init__(self, weights: str | Path | None = None):
        import torch

        from .ordinal_hairmix_net import load_checkpoint

        path = Path(weights or os.environ.get("ORDINAL_HAIRMIX_WEIGHTS") or DEFAULT_WEIGHTS)
        if not path.exists():
            raise FileNotFoundError(f"가중치 파일이 없다: {path} (vision/weights/에 두거나 ORDINAL_HAIRMIX_WEIGHTS로 지정)")
        self._torch = torch
        self.net, _ = load_checkpoint(path)

    def predict_probs(self, crop: Image.Image):
        from .ordinal_hairmix_net import H, LEVELS, OUTPUT_ORDER, W, normalize

        torch = self._torch
        box = model_crop(Box(x=0, y=0, width=crop.width, height=crop.height), lit_fill(crop))
        img = crop.crop((box["x"], box["y"], box["x"] + box["width"], box["y"] + box["height"]))
        img = img.convert("RGB").resize((W, H), Image.BILINEAR)
        x = torch.from_numpy(np.asarray(img, dtype=np.float32).copy()).permute(2, 0, 1).unsqueeze(0)
        with torch.inference_mode():
            p = self.net(normalize(x)).view(len(OUTPUT_ORDER), LEVELS).softmax(-1)
        return {key: p[i].tolist() for i, key in enumerate(OUTPUT_ORDER)}
