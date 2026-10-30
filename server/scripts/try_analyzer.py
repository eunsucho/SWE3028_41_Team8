"""서버 없이 분석기를 사진 폴더에 돌려 보는 도구 (비전 팀용).

    .venv/Scripts/python scripts/try_analyzer.py 사진폴더 [--analyzer vision.example:ColorHeuristicModel] [--out 결과폴더]

결과: 표(콘솔) + 결과폴더/<사진이름>.json + 히트맵 PNG를 사진 위에 겹친 미리보기
"""
from __future__ import annotations

import argparse
import io
import json
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.model_base import load_analyzer  # noqa: E402
from app.schemas import ITEM_KEYS  # noqa: E402

SHORT = {"micro_keratin": "각질", "excess_sebum": "피지", "inter_follicular_erythema": "홍반",
         "follicular_pustule": "농포", "dandruff": "비듬", "hair_loss": "탈모"}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("folder", type=Path)
    ap.add_argument("--analyzer", default="app.inference:MockAnalyzer")
    ap.add_argument("--out", type=Path, default=Path("try_out"))
    args = ap.parse_args()

    analyzer = load_analyzer(args.analyzer)
    args.out.mkdir(parents=True, exist_ok=True)
    photos = sorted(p for p in args.folder.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png"})
    print(f"{analyzer.model_version} · 사진 {len(photos)}장")
    print("사진".ljust(28) + "상태".ljust(12) + "".join(SHORT[k].ljust(6) for k in ITEM_KEYS) + "타입")

    for p in photos:
        data = p.read_bytes()
        out = analyzer.analyze(data)
        r = out.result
        grades = "".join(str(r.items[k].grade).ljust(6) for k in ITEM_KEYS) if r.items else "-" * 6 * len(ITEM_KEYS)
        print(p.name[:26].ljust(28) + r.status.ljust(12) + grades + str(r.scalp_type or ""))
        (args.out / f"{p.stem}.json").write_text(r.model_dump_json(indent=2), encoding="utf-8")
        if out.heatmaps and r.crop:
            base = Image.open(io.BytesIO(data)).convert("RGBA")
            for key, png in out.heatmaps.items():
                over = Image.open(io.BytesIO(png)).convert("RGBA")
                canvas = base.copy()
                canvas.alpha_composite(over, (r.crop.x, r.crop.y))
                canvas.convert("RGB").save(args.out / f"{p.stem}_heat_{key}.jpg", quality=85)

    print(f"\n자세한 결과: {args.out.resolve()}")


if __name__ == "__main__":
    main()
