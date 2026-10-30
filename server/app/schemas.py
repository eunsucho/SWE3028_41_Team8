"""모델 서버 입출력 계약. 이 파일이 원본이고, scripts/export_openapi.py로 shared/openapi.json을 만들어 앱이 타입을 생성한다."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

ItemKey = Literal[
    "micro_keratin",              # 미세각질
    "excess_sebum",               # 피지과다
    "inter_follicular_erythema",  # 모낭사이홍반
    "follicular_pustule",         # 모낭홍반·농포
    "dandruff",                   # 비듬
    "hair_loss",                  # 탈모 (참고 지표)
]
ITEM_KEYS: tuple[str, ...] = ItemKey.__args__  # type: ignore[attr-defined]

ScalpType = Literal["normal", "dry", "oily", "sensitive", "seborrheic", "inflammatory", "dandruff", "hair_loss"]
ObservationStatus = Literal["uploaded", "processing", "done", "error"]
ErrorCode = Literal["quality_low", "not_scalp", "server_error"]


class AnalyzeRequest(BaseModel):
    observation_id: str = Field(description="observations 표의 행 ID")
    image_path: str = Field(description="Storage 버킷 안의 경로. 형식: {user_id}/{observation_id}/original.jpg")


class AnalyzeAccepted(BaseModel):
    observation_id: str
    status: ObservationStatus = Field(description="processing이면 결과를 DB에서 기다린다. done/error면 이미 처리된 요청")


class Quality(BaseModel):
    focus: float = Field(ge=0, le=1, description="선명도. 낮을수록 흐림")
    brightness: float = Field(ge=0, le=1)
    vignette: float = Field(ge=0, le=1, description="렌즈 그림자(시야 밖 검은 영역) 비율")
    passed: bool
    reason: Literal["focus", "brightness", "vignette"] | None = None


class CropBox(BaseModel):
    """원본 사진 기준 픽셀 좌표. 히트맵은 이 영역 기준이다 (T5)."""
    x: int
    y: int
    width: int
    height: int


class ItemResult(BaseModel):
    probs: list[float] = Field(min_length=4, max_length=4, description="정상·경미·중등도·중증 확률")
    expected: float = Field(ge=0, le=3, description="확률의 가중 평균 (0~3)")
    grade: int = Field(ge=0, le=3)
    reference_only: bool = Field(default=False, description="true면 참고 지표. 변화 판정에서 제외")

    @field_validator("probs")
    @classmethod
    def _sum_to_one(cls, v: list[float]) -> list[float]:
        if abs(sum(v) - 1) > 1e-3:
            raise ValueError("probs must sum to 1")
        return v


class AnalysisResult(BaseModel):
    status: Literal["ok", "quality_low", "not_scalp"]
    model_version: str
    rule_version: str
    quality: Quality
    crop: CropBox | None = None
    items: dict[ItemKey, ItemResult] = Field(default_factory=dict)
    scalp_type: ScalpType | None = None
    heatmaps: dict[ItemKey, str] = Field(default_factory=dict, description="Storage 경로")
    confidence: float | None = Field(default=None, ge=0, le=1, description="1에 가까울수록 확신")
    latency_ms: int = 0
