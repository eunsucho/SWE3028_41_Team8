"""ordinal_hairmix 모델 구조와 체크포인트 읽기 (torch·timm만 쓴다).

서버 분석기(vision/ordinal_hairmix.py)와 TFLite 변환 스크립트(tools/model-convert/convert_tflite.py)가
같이 쓴다. 입력 크기·정규화·출력 순서를 한 곳에서만 정하려고 따로 뺐다.
"""
from __future__ import annotations

from pathlib import Path

import timm
import torch
from torch import nn

H, W = 480, 640                     # 학습 입력 크기 (세로 480 × 가로 640)
MEAN = (0.485, 0.456, 0.406)        # ImageNet
STD = (0.229, 0.224, 0.225)
LEVELS = 4                          # [정상, 경미, 중등도, 중증]
# 체크포인트 tasks 순서 = 모델 출력 순서 (server/app/schemas.py ITEM_KEYS와 같다.
# 앱 app/src/domain/items.ts ITEM_ORDER는 화면 순서라 다르다)
TASKS_KO = ["미세각질", "피지과다", "모낭사이홍반", "모낭홍반농포", "비듬", "탈모"]
OUTPUT_ORDER = [
    "micro_keratin",
    "excess_sebum",
    "inter_follicular_erythema",
    "follicular_pustule",
    "dandruff",
    "hair_loss",
]


class ScalpNet(nn.Module):
    """학습 때 구조: timm 백본(분류 head 없음) + Linear(특징 → 6×4 로짓)"""

    def __init__(self, model_name: str):
        super().__init__()
        self.backbone = timm.create_model(model_name, pretrained=False, num_classes=0)
        self.head = nn.Linear(self.backbone.num_features, len(OUTPUT_ORDER) * LEVELS)

    def forward(self, x):
        return self.head(self.backbone(x))


def load_checkpoint(path: str | Path) -> tuple[ScalpNet, dict]:
    """체크포인트 → eval 모드 모델. 빠지거나 남는 가중치, 다른 항목 순서·입력 크기면 멈춘다."""
    # weights_only=True: 텐서·기본 자료형만 읽는다 (임의 코드 실행 없음)
    ckpt = torch.load(path, map_location="cpu", weights_only=True)
    tasks = list(ckpt.get("tasks", []))
    if tasks and tasks != TASKS_KO:
        raise ValueError(f"체크포인트 tasks 순서가 예상과 다르다: {tasks}")
    img_size = list(ckpt.get("args", {}).get("img_size", [H, W]))
    if img_size != [H, W]:
        raise ValueError(f"학습 입력 크기가 {img_size}다. H, W를 맞출 것")
    net = ScalpNet(ckpt["model_name"])
    net.load_state_dict(ckpt["model"], strict=True)
    net.eval()
    return net, ckpt


def normalize(x: torch.Tensor) -> torch.Tensor:
    """RGB 0~255 NCHW → ImageNet 정규화"""
    mean = torch.tensor(MEAN, dtype=x.dtype, device=x.device).view(1, 3, 1, 1) * 255
    std = torch.tensor(STD, dtype=x.dtype, device=x.device).view(1, 3, 1, 1) * 255
    return (x - mean) / std
