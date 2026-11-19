"""비전 팀이 실제 모델을 끼우는 자리.

`ProbabilityModel`을 상속해서 `predict_probs` 하나만 구현하면 된다.
품질 검사, 크롭, 기대값·등급 계산, 두피 타입 규칙, 확신도, 히트맵 PNG 변환, 걸린 시간은 이 클래스가 처리한다.

    class ScalpNet(ProbabilityModel):
        model_version = "scalpnet-0.1"

        def __init__(self):
            self.net = load_my_model("weights.pt")

        def predict_probs(self, crop):
            x = preprocess(crop)                      # PIL.Image (RGB) → 텐서
            out = self.net(x)                          # 6항목 × 4단계 로짓
            return {key: softmax(out[i]).tolist() for i, key in enumerate(ITEM_KEYS)}

서버에서 쓰려면 환경 변수 ANALYZER=모듈경로:클래스명 (예: ANALYZER=vision.scalpnet:ScalpNet).
자세한 설명: docs/model-integration.md
"""
from __future__ import annotations

import importlib
import io
import math
import time
from typing import Mapping, Sequence

import numpy as np
from PIL import Image

from .inference import Analyzer, AnalyzerOutput, measure_quality
from .scalp_type import RULE_VERSION, scalp_type
from .logic import expected_value, grade_from_probs
from .schemas import ITEM_KEYS, AnalysisResult, ItemResult

# 참고 지표: 좋아짐·나빠짐 비교에서 뺀다 (두피 타입 '탈모성'과 '양호' 계산에는 들어간다)
REFERENCE_ONLY = {"hair_loss"}
# 히트맵 색 (빨강, 값이 클수록 진하고 불투명)
HEATMAP_MAX_ALPHA = 170


class ModelContractError(ValueError):
    """모델 출력이 약속(6항목 × 확률 4개, 합 1)과 다를 때"""


class ProbabilityModel:
    model_version: str = "unnamed-model"

    # ───── 비전 팀이 구현 ─────
    def predict_probs(self, crop: Image.Image) -> Mapping[str, Sequence[float]]:
        """크롭된 두피 사진(RGB) → {항목 키: [정상, 경미, 중등도, 중증] 확률}. 6개 항목 모두."""
        raise NotImplementedError

    def predict_heatmaps(self, crop: Image.Image, probs: Mapping[str, Sequence[float]]) -> Mapping[str, np.ndarray]:
        """선택. {항목 키: 0~1 값의 2차원 배열}. 크기는 아무거나 — 크롭 크기로 늘려서 저장한다.
        보통 가장 심한 항목 하나만 주면 된다 (Grad-CAM 등)."""
        return {}

    # ───── 공통 처리 (고치지 않아도 됨) ─────
    def analyze(self, image: bytes) -> AnalyzerOutput:
        started = time.perf_counter()
        img = Image.open(io.BytesIO(image))
        img.load()
        img = img.convert("RGB")
        quality, crop_box = measure_quality(img)
        base = dict(model_version=self.model_version, rule_version=RULE_VERSION, quality=quality, crop=crop_box)
        if not quality.passed or crop_box is None:
            return AnalyzerOutput(AnalysisResult(status="quality_low", **base))

        crop = img.crop((crop_box.x, crop_box.y, crop_box.x + crop_box.width, crop_box.y + crop_box.height))
        probs = validate_probs(self.predict_probs(crop))

        items = {
            key: ItemResult(probs=p, expected=expected_value(p), grade=grade_from_probs(p), reference_only=key in REFERENCE_ONLY)
            for key, p in probs.items()
        }
        heatmaps = {key: heatmap_png(arr, crop_box.width, crop_box.height)
                    for key, arr in self.predict_heatmaps(crop, probs).items() if key in ITEM_KEYS}
        result = AnalysisResult(
            status="ok", items=items, scalp_type=scalp_type(items), confidence=confidence(probs.values()),
            latency_ms=int((time.perf_counter() - started) * 1000), **base,
        )
        return AnalyzerOutput(result, heatmaps)


def validate_probs(raw: Mapping[str, Sequence[float]]) -> dict[str, list[float]]:
    """6항목 모두, 각 확률 4개, 음수 없음, 합 1(±0.01). 합은 1로 다시 맞추고 소수 4자리로 자른다."""
    missing = [k for k in ITEM_KEYS if k not in raw]
    if missing:
        raise ModelContractError(f"missing items: {missing}")
    out: dict[str, list[float]] = {}
    for key in ITEM_KEYS:
        p = [float(x) for x in raw[key]]
        if len(p) != 4:
            raise ModelContractError(f"{key}: need 4 probabilities, got {len(p)}")
        if any(x < 0 or math.isnan(x) for x in p):
            raise ModelContractError(f"{key}: negative or NaN probability")
        total = sum(p)
        if abs(total - 1) > 0.01:
            raise ModelContractError(f"{key}: probabilities sum to {total:.4f}, expected 1")
        p = [round(x / total, 4) for x in p]
        p[-1] = round(1 - sum(p[:-1]), 4)
        out[key] = p
    return out


def confidence(prob_lists) -> float:
    """1 - 평균 정규화 엔트로피. 1에 가까울수록 모델이 확신."""
    ents = [-sum(x * math.log(x) for x in p if x > 0) / math.log(4) for p in prob_lists]
    return round(1 - sum(ents) / len(ents), 3) if ents else 0.0


def heatmap_png(values: np.ndarray, width: int, height: int) -> bytes:
    """0~1 배열 → 크롭 크기의 반투명 빨간 PNG (앱이 사진 위 crop 위치에 겹친다)"""
    v = np.clip(np.nan_to_num(np.asarray(values, dtype=np.float32)), 0, 1)
    if v.ndim != 2:
        raise ModelContractError(f"heatmap must be 2D, got shape {v.shape}")
    rgba = np.zeros((*v.shape, 4), dtype=np.uint8)
    rgba[..., 0] = 255
    rgba[..., 1] = (90 * (1 - v)).astype(np.uint8)
    rgba[..., 3] = (v * HEATMAP_MAX_ALPHA).astype(np.uint8)
    buf = io.BytesIO()
    Image.fromarray(rgba, "RGBA").resize((max(1, width), max(1, height)), Image.BILINEAR).save(buf, format="PNG")
    return buf.getvalue()


def load_analyzer(spec: str) -> Analyzer:
    """'모듈:클래스' 문자열로 분석기를 만든다. 예: 'app.inference:MockAnalyzer'"""
    module_name, _, class_name = spec.partition(":")
    if not class_name:
        raise ValueError(f"ANALYZER must look like 'package.module:ClassName', got {spec!r}")
    cls = getattr(importlib.import_module(module_name), class_name)
    return cls()
