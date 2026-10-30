import io
import uuid
from datetime import datetime, timedelta, timezone

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.inference import MockAnalyzer
from app.main import create_app
from app.repo import InMemoryRepo, Observation
from app.settings import Settings

USER = str(uuid.UUID(int=1))
OTHER = str(uuid.UUID(int=2))


def scalp_like_jpeg(seed: int = 0, brightness: int = 170) -> bytes:
    """현미경 사진처럼 가운데 원 안에만 질감이 있고 바깥은 검은 이미지."""
    rng = np.random.default_rng(seed)
    h, w = 480, 640
    img = np.zeros((h, w, 3), dtype=np.uint8)
    yy, xx = np.mgrid[0:h, 0:w]
    inside = (yy - h / 2) ** 2 + (xx - w / 2) ** 2 < (h * 0.45) ** 2
    texture = rng.integers(0, 90, size=(h, w, 1)) + brightness - 45
    img[inside] = np.clip(np.broadcast_to(texture, (h, w, 3))[inside], 0, 255)
    buf = io.BytesIO()
    Image.fromarray(img).save(buf, format="JPEG", quality=92)
    return buf.getvalue()


def dark_jpeg() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (640, 480), (8, 8, 8)).save(buf, format="JPEG")
    return buf.getvalue()


class CountingAnalyzer(MockAnalyzer):
    def __init__(self):
        super().__init__()
        self.calls = 0

    def analyze(self, image: bytes):
        self.calls += 1
        return super().analyze(image)


@pytest.fixture
def repo():
    return InMemoryRepo()


@pytest.fixture
def analyzer():
    return CountingAnalyzer()


@pytest.fixture
def client(repo, analyzer):
    app = create_app(repo=repo, analyzer=analyzer, settings=Settings(auth_mode="dev", repo="memory"))
    return TestClient(app)


def auth(user: str = USER) -> dict:
    return {"Authorization": f"Bearer dev:{user}"}


def add_observation(repo: InMemoryRepo, *, user: str = USER, image: bytes | None = None, washed: float | None = 12,
                    created_at: datetime | None = None, status: str = "uploaded", result: dict | None = None) -> Observation:
    obs_id = str(uuid.uuid4())
    path = f"{user}/{obs_id}/original.jpg"
    repo.files[path] = image if image is not None else scalp_like_jpeg()
    obs = Observation(id=obs_id, user_id=user, image_path=path, status=status, washed_hours_ago=washed,
                      created_at=created_at or datetime.now(timezone.utc), result=result)
    repo.observations[obs_id] = obs
    return obs


def an_hour_ago() -> datetime:
    return datetime.now(timezone.utc) - timedelta(hours=1)
