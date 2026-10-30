"""앱 타입 생성용 OpenAPI 스키마를 shared/openapi.json으로 내보낸다. 스키마를 바꾸면 다시 실행한다."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.main import create_app  # noqa: E402
from app.repo import InMemoryRepo  # noqa: E402
from app.settings import Settings  # noqa: E402

out = Path(__file__).resolve().parents[2] / "shared" / "openapi.json"
spec = create_app(repo=InMemoryRepo(), settings=Settings()).openapi()
out.write_text(json.dumps(spec, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"wrote {out}")
