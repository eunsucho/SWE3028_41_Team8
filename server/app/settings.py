from __future__ import annotations

import os
from dataclasses import dataclass, field

from .logic import CHANGE_THRESHOLD


@dataclass(frozen=True)
class Settings:
    # dev: "Bearer dev:<user_id>" 토큰을 그대로 믿는다 (로컬 개발·테스트 전용)
    # supabase: Supabase Auth에 토큰을 확인한다
    auth_mode: str = "dev"
    # memory: 메모리 저장소 (테스트), supabase: 실제 Supabase DB와 Storage
    repo: str = "memory"
    supabase_url: str = ""
    supabase_service_role_key: str = field(default="", repr=False)
    storage_bucket: str = "scalp"
    # 같은 부위를 다시 찍을 때의 흔들림. 반복성 실험(R4) 결과로 교체 예정
    change_threshold: float = CHANGE_THRESHOLD
    # 분석기 '모듈:클래스'. 비전 팀 모델로 바꿀 때 이 값만 바꾼다 (docs/model-integration.md)
    analyzer: str = "app.inference:MockAnalyzer"
    # 브라우저에서 부를 수 있는 출처. 쉼표로 구분, 기본은 모두
    cors_origins: tuple[str, ...] = ("*",)

    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            auth_mode=os.environ.get("AUTH_MODE", "dev"),
            repo=os.environ.get("REPO", "memory"),
            supabase_url=os.environ.get("SUPABASE_URL", "").rstrip("/"),
            supabase_service_role_key=os.environ.get("SUPABASE_SERVICE_ROLE_KEY", ""),
            storage_bucket=os.environ.get("STORAGE_BUCKET", "scalp"),
            change_threshold=float(os.environ.get("CHANGE_THRESHOLD", str(CHANGE_THRESHOLD))),
            analyzer=os.environ.get("ANALYZER", "app.inference:MockAnalyzer"),
            cors_origins=tuple(o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()),
        )
