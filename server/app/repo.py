"""DB와 Storage 접근. 테스트는 InMemoryRepo, 실제 운영은 SupabaseRepo를 쓴다."""
from __future__ import annotations

from datetime import datetime
from typing import Any, Protocol

import httpx
from pydantic import BaseModel, Field


class Observation(BaseModel):
    id: str
    user_id: str
    image_path: str
    status: str
    created_at: datetime
    washed_hours_ago: float | None = None
    experiment_id: str | None = None
    result: dict[str, Any] | None = None
    error_code: str | None = None
    prev_observation_id: str | None = None
    changes: dict[str, str] = Field(default_factory=dict)
    condition_match: bool | None = None
    model_version: str | None = None


class Repo(Protocol):
    def get_observation(self, observation_id: str) -> Observation | None: ...
    def update_observation(self, observation_id: str, **fields: Any) -> None: ...
    def get_previous_done(self, user_id: str, before: datetime) -> Observation | None: ...
    def download(self, path: str) -> bytes: ...
    def upload(self, path: str, data: bytes, content_type: str) -> None: ...


class InMemoryRepo:
    def __init__(self) -> None:
        self.observations: dict[str, Observation] = {}
        self.files: dict[str, bytes] = {}

    def get_observation(self, observation_id: str) -> Observation | None:
        return self.observations.get(observation_id)

    def update_observation(self, observation_id: str, **fields: Any) -> None:
        obs = self.observations[observation_id]
        self.observations[observation_id] = obs.model_copy(update=fields)

    def get_previous_done(self, user_id: str, before: datetime) -> Observation | None:
        done = [o for o in self.observations.values()
                if o.user_id == user_id and o.status == "done" and o.created_at < before]
        return max(done, key=lambda o: o.created_at, default=None)

    def download(self, path: str) -> bytes:
        if path not in self.files:
            raise FileNotFoundError(path)
        return self.files[path]

    def upload(self, path: str, data: bytes, content_type: str) -> None:
        self.files[path] = data


class SupabaseRepo:
    """서비스 키로 PostgREST와 Storage REST를 직접 호출한다 (supabase-py 의존성 없이)."""

    def __init__(self, url: str, service_key: str, bucket: str, client: httpx.Client | None = None) -> None:
        if not url or not service_key:
            raise ValueError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for REPO=supabase")
        self.url = url
        self.bucket = bucket
        self.http = client or httpx.Client(timeout=20)
        # 옛 service_role 키(JWT)는 Authorization에도 넣고, 새 비밀 키(sb_secret_...)는 apikey 헤더만 쓴다
        self.headers = {"apikey": service_key}
        if service_key.startswith("eyJ"):
            self.headers["Authorization"] = f"Bearer {service_key}"

    def _rest(self, table: str) -> str:
        return f"{self.url}/rest/v1/{table}"

    def get_observation(self, observation_id: str) -> Observation | None:
        r = self.http.get(self._rest("observations"), headers=self.headers,
                          params={"id": f"eq.{observation_id}", "select": "*"})
        r.raise_for_status()
        rows = r.json()
        return Observation.model_validate(rows[0]) if rows else None

    def update_observation(self, observation_id: str, **fields: Any) -> None:
        r = self.http.patch(self._rest("observations"), headers={**self.headers, "Prefer": "return=minimal"},
                            params={"id": f"eq.{observation_id}"}, json=fields)
        r.raise_for_status()

    def get_previous_done(self, user_id: str, before: datetime) -> Observation | None:
        r = self.http.get(self._rest("observations"), headers=self.headers, params={
            "user_id": f"eq.{user_id}", "status": "eq.done", "created_at": f"lt.{before.isoformat()}",
            "order": "created_at.desc", "limit": "1", "select": "*"})
        r.raise_for_status()
        rows = r.json()
        return Observation.model_validate(rows[0]) if rows else None

    def download(self, path: str) -> bytes:
        r = self.http.get(f"{self.url}/storage/v1/object/{self.bucket}/{path}", headers=self.headers)
        # Supabase Storage는 없는 파일을 400 + {"statusCode":"404","error":"not_found"}로 돌려준다
        if r.status_code == 404 or (r.status_code == 400 and '"not_found"' in r.text):
            raise FileNotFoundError(path)
        r.raise_for_status()
        return r.content

    def upload(self, path: str, data: bytes, content_type: str) -> None:
        r = self.http.post(f"{self.url}/storage/v1/object/{self.bucket}/{path}",
                           headers={**self.headers, "Content-Type": content_type, "x-upsert": "true"}, content=data)
        r.raise_for_status()
