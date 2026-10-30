"""요청자 확인 (T3). dev 모드는 로컬 개발 전용이며 배포 환경에서는 AUTH_MODE=supabase를 쓴다."""
from __future__ import annotations

import uuid

import httpx

from .settings import Settings


class AuthError(Exception):
    pass


def user_id_from_header(authorization: str | None, settings: Settings, http: httpx.Client | None = None) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise AuthError("missing bearer token")
    token = authorization.removeprefix("Bearer ").strip()

    if settings.auth_mode == "dev":
        if not token.startswith("dev:"):
            raise AuthError("dev mode expects 'dev:<user_id>'")
        try:
            return str(uuid.UUID(token.removeprefix("dev:")))
        except ValueError as e:
            raise AuthError("invalid dev user id") from e

    if settings.auth_mode == "supabase":
        client = http or httpx.Client(timeout=10)
        r = client.get(f"{settings.supabase_url}/auth/v1/user",
                       headers={"apikey": settings.supabase_service_role_key, "Authorization": f"Bearer {token}"})
        if r.status_code != 200:
            raise AuthError("token rejected by supabase")
        return r.json()["id"]

    raise AuthError(f"unknown auth mode {settings.auth_mode}")
