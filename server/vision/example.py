"""예시 모델: 사진 밝기와 붉은 기만 보고 확률을 정하는 장난감. 실제 모델로 바꿀 때 이 파일을 복사해서 시작하면 된다.

    ANALYZER=vision.example:ColorHeuristicModel
"""
from __future__ import annotations

import numpy as np

from app.model_base import ProbabilityModel
from app.schemas import ITEM_KEYS


def _softmax(x: np.ndarray) -> np.ndarray:
    e = np.exp(x - x.max())
    return e / e.sum()


class ColorHeuristicModel(ProbabilityModel):
    model_version = "color-heuristic-0.1"

    def predict_probs(self, crop):
        rgb = np.asarray(crop.resize((128, 128)), dtype=np.float32) / 255
        redness = float((rgb[..., 0] - rgb[..., 1:].mean(axis=-1)).mean())  # 붉은 기
        shine = float((rgb.mean(axis=-1) > 0.85).mean())                    # 번들거림(피지)
        whites = float((rgb.min(axis=-1) > 0.8).mean())                     # 흰 각질
        score = {
            "excess_sebum": shine * 12,
            "micro_keratin": whites * 10,
            "dandruff": whites * 6,
            "inter_follicular_erythema": redness * 10,
            "follicular_pustule": redness * 4,
            "hair_loss": 0.5,
        }
        levels = np.arange(4, dtype=np.float32)
        return {k: _softmax(-((levels - min(3.0, score[k])) ** 2)).tolist() for k in ITEM_KEYS}

    def predict_heatmaps(self, crop, probs):
        rgb = np.asarray(crop.resize((64, 64)), dtype=np.float32) / 255
        red = np.clip((rgb[..., 0] - rgb[..., 1:].mean(axis=-1)) * 4, 0, 1)
        return {"inter_follicular_erythema": red}
