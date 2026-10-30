"""분석기. 지금은 MockAnalyzer(가짜 모델)만 있고, 비전 팀이 같은 인터페이스로 실제 모델을 넣는다.

가짜라도 크롭·품질 계산은 실제 이미지에서 한다. 앱과 서버의 품질 기준을 맞추는 출발점(T11)으로 쓰기 위해서다.
"""
from __future__ import annotations

import hashlib
import io
import math
import random
import time
from dataclasses import dataclass, field
from typing import Protocol

import numpy as np
from PIL import Image

from .logic import expected_value, grade_from_probs
from .schemas import ITEM_KEYS, AnalysisResult, CropBox, ItemResult, Quality

ANALYSIS_SIZE = 320  # 품질 계산 전 이 너비로 줄인다 (앱도 같은 크기로 줄여서 계산)
DARK_LEVEL = 25      # 이보다 어두운 픽셀은 렌즈 시야 밖으로 본다
FOCUS_SCALE = 300.0  # 라플라시안 분산을 0~1로 바꾸는 기준값 (실제 렌즈 사진으로 조정 필요)
MIN_FOCUS = 0.15
MIN_BRIGHTNESS, MAX_BRIGHTNESS = 0.15, 0.92
MAX_VIGNETTE = 0.85
RULE_VERSION = "type-rules-v0"


@dataclass
class AnalyzerOutput:
    result: AnalysisResult
    heatmaps: dict[str, bytes] = field(default_factory=dict)  # item -> PNG bytes (크롭 영역 크기)


class Analyzer(Protocol):
    model_version: str

    def analyze(self, image: bytes) -> AnalyzerOutput: ...


def _gray_small(img: Image.Image) -> np.ndarray:
    w, h = img.size
    scale = ANALYSIS_SIZE / w
    small = img.convert("L").resize((ANALYSIS_SIZE, max(1, round(h * scale))))
    return np.asarray(small, dtype=np.float32)


def measure_quality(img: Image.Image) -> tuple[Quality, CropBox | None]:
    gray = _gray_small(img)
    lit = gray > DARK_LEVEL
    vignette = float(1 - lit.mean())
    if not lit.any():
        return Quality(focus=0, brightness=0, vignette=1, passed=False, reason="brightness"), None

    ys, xs = np.nonzero(lit)
    scale = img.size[0] / gray.shape[1]
    crop = CropBox(x=int(xs.min() * scale), y=int(ys.min() * scale),
                   width=int((xs.max() - xs.min() + 1) * scale), height=int((ys.max() - ys.min() + 1) * scale))

    inner = gray[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    brightness = float(gray[lit].mean() / 255)
    lap = (-4 * inner[1:-1, 1:-1] + inner[:-2, 1:-1] + inner[2:, 1:-1] + inner[1:-1, :-2] + inner[1:-1, 2:])
    focus = float(min(1.0, lap.var() / FOCUS_SCALE)) if lap.size else 0.0

    reason = None
    if not MIN_BRIGHTNESS <= brightness <= MAX_BRIGHTNESS:
        reason = "brightness"
    elif focus < MIN_FOCUS:
        reason = "focus"
    elif vignette > MAX_VIGNETTE:
        reason = "vignette"
    q = Quality(focus=round(focus, 3), brightness=round(brightness, 3), vignette=round(vignette, 3),
                passed=reason is None, reason=reason)
    return q, crop


def scalp_type_v0(items: dict[str, ItemResult]) -> str:
    """임시 규칙. 비전 팀의 8개 유형 규칙표가 오면 교체한다 (rule_version도 올린다)."""
    g = {k: v.grade for k, v in items.items() if not v.reference_only}
    if all(v == 0 for v in g.values()):
        return "normal"
    if g["follicular_pustule"] >= 2:
        return "inflammatory"
    if g["excess_sebum"] >= 2 and g["inter_follicular_erythema"] >= 2:
        return "seborrheic"
    dominant = max(g, key=lambda k: (g[k], items[k].expected))
    return {"excess_sebum": "oily", "micro_keratin": "dry", "inter_follicular_erythema": "sensitive",
            "dandruff": "dandruff", "follicular_pustule": "inflammatory"}[dominant]


def _heatmap_png(width: int, height: int, rng: random.Random) -> bytes:
    """크롭 영역 크기의 반투명 빨간 얼룩. 실제 모델에서는 Grad-CAM 결과로 바뀐다."""
    w, h = max(1, width // 4), max(1, height // 4)
    yy, xx = np.mgrid[0:h, 0:w]
    cx, cy = rng.uniform(0.3, 0.7) * w, rng.uniform(0.3, 0.7) * h
    blob = np.exp(-(((xx - cx) / (0.22 * w)) ** 2 + ((yy - cy) / (0.22 * h)) ** 2))
    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[..., 0] = 255
    rgba[..., 1] = (90 * (1 - blob)).astype(np.uint8)
    rgba[..., 3] = (blob * 170).astype(np.uint8)
    buf = io.BytesIO()
    Image.fromarray(rgba, "RGBA").resize((width, height)).save(buf, format="PNG")
    return buf.getvalue()


class MockAnalyzer:
    """같은 사진이면 항상 같은 결과를 내는 가짜 모델."""

    model_version = "mock-0.1"

    def analyze(self, image: bytes) -> AnalyzerOutput:
        started = time.perf_counter()
        img = Image.open(io.BytesIO(image))
        img.load()
        quality, crop = measure_quality(img)
        base = dict(model_version=self.model_version, rule_version=RULE_VERSION, quality=quality, crop=crop)
        if not quality.passed:
            return AnalyzerOutput(AnalysisResult(status="quality_low", **base))

        seed = int(hashlib.sha256(image).hexdigest()[:12], 16)
        items: dict[str, ItemResult] = {}
        entropies = []
        for i, key in enumerate(ITEM_KEYS):
            rng = random.Random(seed + i)
            raw = [rng.gammavariate(a, 1) for a in (1.2, 2.0, 1.4, 0.5)]
            probs = [round(x / sum(raw), 4) for x in raw]
            probs[-1] = round(1 - sum(probs[:-1]), 4)
            items[key] = ItemResult(probs=probs, expected=expected_value(probs), grade=grade_from_probs(probs),
                                    reference_only=key == "hair_loss")
            entropies.append(-sum(p * math.log(p) for p in probs if p > 0) / math.log(4))

        worst = max((k for k in items if not items[k].reference_only), key=lambda k: items[k].expected)
        heatmaps = {worst: _heatmap_png(crop.width, crop.height, random.Random(seed))} if crop else {}
        result = AnalysisResult(status="ok", items=items, scalp_type=scalp_type_v0(items),
                                confidence=round(1 - sum(entropies) / len(entropies), 3),
                                latency_ms=int((time.perf_counter() - started) * 1000), **base)
        return AnalyzerOutput(result, heatmaps)
