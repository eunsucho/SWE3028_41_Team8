"""SupabaseRepo·Supabase 인증이 올바른 주소·헤더·쿼리로 요청하는지 가짜 HTTP로 확인한다 (실제 네트워크 없음)."""
import json
from datetime import datetime, timezone

import httpx
import pytest

from app.auth import AuthError, user_id_from_header
from app.repo import SupabaseRepo
from app.settings import Settings

URL = "https://proj.supabase.co"
ROW = {
    "id": "obs-1", "user_id": "user-1", "image_path": "user-1/obs-1/original.jpg", "status": "uploaded",
    "created_at": "2026-11-02T12:00:00+00:00", "washed_hours_ago": 9, "experiment_id": None, "result": None,
    "error_code": None, "prev_observation_id": None, "changes": {}, "condition_match": None, "model_version": None,
    # 서버가 모르는 칸이 있어도 무시해야 한다
    "tags": ["음주"], "site": "crown", "usage_check": None, "device_model": None, "lens_model": None,
}


def make(handler, key="sb_secret_abc"):
    seen: list[httpx.Request] = []

    def wrapped(request: httpx.Request):
        seen.append(request)
        return handler(request)

    return SupabaseRepo(URL, key, "scalp", client=httpx.Client(transport=httpx.MockTransport(wrapped))), seen


def test_관측_읽기는_id로_PostgREST_조회():
    repo, seen = make(lambda r: httpx.Response(200, json=[ROW]))
    obs = repo.get_observation("obs-1")
    assert obs.id == "obs-1" and obs.washed_hours_ago == 9
    req = seen[0]
    assert req.url.path == "/rest/v1/observations"
    assert req.url.params["id"] == "eq.obs-1"


def test_없는_관측은_None():
    repo, _ = make(lambda r: httpx.Response(200, json=[]))
    assert repo.get_observation("nope") is None


def test_새_비밀키는_apikey_헤더만():
    repo, seen = make(lambda r: httpx.Response(200, json=[]), key="sb_secret_abc")
    repo.get_observation("x")
    assert seen[0].headers["apikey"] == "sb_secret_abc"
    assert "authorization" not in seen[0].headers


def test_옛_service_role_키는_Authorization에도():
    repo, seen = make(lambda r: httpx.Response(200, json=[]), key="eyJhbGciOi.test")
    repo.get_observation("x")
    assert seen[0].headers["authorization"] == "Bearer eyJhbGciOi.test"


def test_결과_쓰기는_PATCH_JSON():
    repo, seen = make(lambda r: httpx.Response(204))
    repo.update_observation("obs-1", status="done", changes={"dandruff": "improved"}, condition_match=True)
    req = seen[0]
    assert req.method == "PATCH"
    assert req.url.params["id"] == "eq.obs-1"
    assert json.loads(req.content) == {"status": "done", "changes": {"dandruff": "improved"}, "condition_match": True}
    assert req.headers["prefer"] == "return=minimal"


def test_직전_완료_기록_쿼리():
    repo, seen = make(lambda r: httpx.Response(200, json=[{**ROW, "id": "prev", "status": "done"}]))
    prev = repo.get_previous_done("user-1", datetime(2026, 11, 2, 12, tzinfo=timezone.utc))
    assert prev.id == "prev"
    p = seen[0].url.params
    assert p["user_id"] == "eq.user-1"
    assert p["status"] == "eq.done"
    assert p["created_at"] == "lt.2026-11-02T12:00:00+00:00"
    assert p["order"] == "created_at.desc" and p["limit"] == "1"


def test_사진_내려받기와_없는_사진():
    def handler(r):
        return httpx.Response(200, content=b"jpg") if r.url.path.endswith("original.jpg") else httpx.Response(404)

    repo, seen = make(handler)
    assert repo.download("user-1/obs-1/original.jpg") == b"jpg"
    assert seen[0].url.path == "/storage/v1/object/scalp/user-1/obs-1/original.jpg"
    with pytest.raises(FileNotFoundError):
        repo.download("user-1/obs-1/missing.png")


def test_히트맵_올리기는_덮어쓰기_허용():
    repo, seen = make(lambda r: httpx.Response(200, json={"Key": "x"}))
    repo.upload("user-1/obs-1/heatmap_dandruff.png", b"png", "image/png")
    req = seen[0]
    assert req.method == "POST"
    assert req.headers["x-upsert"] == "true"
    assert req.headers["content-type"] == "image/png"


def test_서버_오류는_예외로():
    repo, _ = make(lambda r: httpx.Response(500))
    with pytest.raises(httpx.HTTPStatusError):
        repo.update_observation("obs-1", status="done")


def test_키가_없으면_시작부터_거부():
    with pytest.raises(ValueError):
        SupabaseRepo(URL, "", "scalp")


def test_supabase_인증은_토큰으로_사용자_확인():
    settings = Settings(auth_mode="supabase", supabase_url=URL, supabase_service_role_key="sb_secret_abc")
    seen = []

    def handler(r):
        seen.append(r)
        return httpx.Response(200, json={"id": "user-1"}) if r.headers["authorization"] == "Bearer good" else httpx.Response(401)

    http = httpx.Client(transport=httpx.MockTransport(handler))
    assert user_id_from_header("Bearer good", settings, http) == "user-1"
    assert seen[0].url.path == "/auth/v1/user"
    with pytest.raises(AuthError):
        user_id_from_header("Bearer bad", settings, http)


def test_Supabase식_없는_파일_응답도_FileNotFound():
    body = {"statusCode": "404", "error": "not_found", "message": "Object not found"}
    repo, _ = make(lambda r: httpx.Response(400, json=body))
    with pytest.raises(FileNotFoundError):
        repo.download("user-1/obs-1/original.jpg")
