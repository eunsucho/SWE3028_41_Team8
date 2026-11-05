"""POST /v1/analyze 계약 테스트 (기술 인터페이스 논의안 T1~T7)."""
from datetime import datetime, timedelta, timezone

import pytest

from app.schemas import ITEM_KEYS, AnalysisResult
from tests.conftest import OTHER, USER, add_observation, auth, dark_jpeg, scalp_like_jpeg


def post(client, obs, headers=None):
    return client.post("/v1/analyze", json={"observation_id": obs.id, "image_path": obs.image_path},
                       headers=headers if headers is not None else auth())


def test_health(client):
    assert client.get("/healthz").json()["status"] == "ok"


def test_requires_login(client, repo):
    obs = add_observation(repo)
    assert post(client, obs, headers={}).status_code == 401


def test_rejects_someone_elses_observation(client, repo):
    obs = add_observation(repo, user=OTHER)
    assert post(client, obs, headers=auth(USER)).status_code == 403


def test_unknown_observation_is_404(client, repo):
    obs = add_observation(repo)
    repo.observations.pop(obs.id)
    assert post(client, obs).status_code == 404


def test_image_path_must_match_observation(client, repo):
    obs = add_observation(repo)
    res = client.post("/v1/analyze", json={"observation_id": obs.id, "image_path": f"{USER}/other/original.jpg"},
                      headers=auth())
    assert res.status_code == 422


def test_accepts_then_writes_result_to_db(client, repo):
    obs = add_observation(repo)
    res = post(client, obs)
    assert res.status_code == 202
    assert res.json()["observation_id"] == obs.id

    saved = repo.observations[obs.id]
    assert saved.status == "done"
    result = AnalysisResult.model_validate(saved.result)
    assert result.status == "ok"
    assert set(result.items) == set(ITEM_KEYS)
    for item in result.items.values():
        assert sum(item.probs) == pytest.approx(1.0, abs=1e-6)
        assert 0 <= item.expected <= 3
    assert result.items["hair_loss"].reference_only is True
    assert result.crop is not None and result.crop.width > 0
    # T5: 히트맵은 크롭 기준이며 Storage에 실제로 저장된다
    for path in result.heatmaps.values():
        assert path in repo.files


def test_same_request_twice_does_not_rerun(client, repo, analyzer):
    obs = add_observation(repo)
    post(client, obs)
    first = repo.observations[obs.id].result
    res = post(client, obs)
    assert res.status_code == 202
    assert res.json()["status"] == "done"
    assert analyzer.calls == 1
    assert repo.observations[obs.id].result == first


def test_dark_photo_is_quality_low(client, repo):
    obs = add_observation(repo, image=dark_jpeg())
    post(client, obs)
    saved = repo.observations[obs.id]
    assert saved.status == "error"
    assert saved.error_code == "quality_low"


def test_compares_with_previous_record(client, repo):
    prev = add_observation(repo, image=scalp_like_jpeg(seed=1), washed=6,
                           created_at=datetime.now(timezone.utc) - timedelta(days=3))
    post(client, prev)
    cur = add_observation(repo, image=scalp_like_jpeg(seed=2), washed=13)
    post(client, cur)

    saved = repo.observations[cur.id]
    assert saved.prev_observation_id == prev.id
    assert set(saved.changes) == set(ITEM_KEYS) - {"hair_loss"}
    assert set(saved.changes.values()) <= {"improved", "worsened", "same"}
    assert saved.condition_match is False


def test_first_record_has_no_comparison(client, repo):
    obs = add_observation(repo)
    post(client, obs)
    saved = repo.observations[obs.id]
    assert saved.prev_observation_id is None
    assert saved.changes == {}


def test_server_error_marks_observation(client, repo):
    obs = add_observation(repo)
    repo.files.pop(obs.image_path)
    post(client, obs)
    saved = repo.observations[obs.id]
    assert saved.status == "error"
    assert saved.error_code == "server_error"


def test_openapi_lists_analyze_endpoint(client):
    spec = client.get("/openapi.json").json()
    assert "/v1/analyze" in spec["paths"]
    assert "AnalysisResult" in spec["components"]["schemas"]


def test_브라우저_사전요청_CORS_허용(client):
    r = client.options("/v1/analyze", headers={"Origin": "https://dupilog.expo.app", "Access-Control-Request-Method": "POST",
                                               "Access-Control-Request-Headers": "authorization,content-type"})
    assert r.status_code == 200
    assert r.headers["access-control-allow-origin"] in ("*", "https://dupilog.expo.app")


def test_흐린_사진은_시야_테두리가_있어도_focus로_걸린다():
    import io
    import numpy as np
    from PIL import Image
    from app.inference import measure_quality
    h, w = 480, 640
    img = np.zeros((h, w, 3), dtype=np.uint8)
    yy, xx = np.mgrid[0:h, 0:w]
    img[(yy - h / 2) ** 2 + (xx - w / 2) ** 2 < (h * 0.45) ** 2] = 150  # 질감 없는 밝은 원
    q, crop = measure_quality(Image.fromarray(img))
    assert crop is not None
    assert q.passed is False and q.reason == "focus"
