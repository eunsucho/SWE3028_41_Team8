"""반복 촬영 흔들림 측정 → "좋아짐/나빠짐" 기준값(CHANGE_THRESHOLD) 추천.

같은 사람·같은 자리를 연달아 찍은 사진을 세트별 폴더에 넣는다.

    반복촬영/
      A_정수리/  1.jpg 2.jpg 3.jpg 4.jpg 5.jpg
      B_정수리/  ...

    .venv/Scripts/python scripts/repeatability.py 반복촬영 --analyzer vision.scalpnet:ScalpNet

세트마다 항목별 기대값의 (최대-최소)를 재고, 모든 세트·항목의 흔들림 중 95번째 백분위를 기준값으로 추천한다.
같은 사진을 다시 찍었을 뿐인데 이보다 크게 움직이는 경우는 드물다는 뜻이다.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.model_base import load_analyzer  # noqa: E402
from app.schemas import ITEM_KEYS  # noqa: E402

PHOTO = {".jpg", ".jpeg", ".png"}


def spreads_for_set(scores: list[dict[str, float]]) -> dict[str, float]:
    """한 세트(같은 자리 반복)의 항목별 흔들림 = 최대 - 최소"""
    out: dict[str, float] = {}
    for key in ITEM_KEYS:
        vals = [s[key] for s in scores if key in s]
        if len(vals) >= 2:
            out[key] = round(max(vals) - min(vals), 4)
    return out


def percentile(values: list[float], q: float) -> float:
    if not values:
        return 0.0
    v = sorted(values)
    pos = (len(v) - 1) * q
    lo, hi = int(pos), min(int(pos) + 1, len(v) - 1)
    return round(v[lo] + (v[hi] - v[lo]) * (pos - lo), 4)


def recommend(all_spreads: list[dict[str, float]], q: float = 0.95, floor: float = 0.1) -> dict:
    """참고 항목(탈모)은 빼고, 모든 세트·항목 흔들림의 q 백분위. 너무 작으면 floor."""
    flat = [v for s in all_spreads for k, v in s.items() if k != "hair_loss"]
    per_item = {k: percentile([s[k] for s in all_spreads if k in s], q) for k in ITEM_KEYS if k != "hair_loss"}
    return {"threshold": max(floor, percentile(flat, q)), "per_item_p95": per_item, "samples": len(flat)}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("root", type=Path)
    ap.add_argument("--analyzer", default="app.inference:MockAnalyzer")
    args = ap.parse_args()

    analyzer = load_analyzer(args.analyzer)
    sets = sorted(p for p in args.root.iterdir() if p.is_dir())
    all_spreads, skipped = [], 0
    print(f"{analyzer.model_version} · 세트 {len(sets)}개")
    for folder in sets:
        scores = []
        for photo in sorted(p for p in folder.iterdir() if p.suffix.lower() in PHOTO):
            r = analyzer.analyze(photo.read_bytes()).result
            if r.status != "ok":
                skipped += 1
                continue
            scores.append({k: v.expected for k, v in r.items.items()})
        s = spreads_for_set(scores)
        all_spreads.append(s)
        worst = max(s.items(), key=lambda kv: kv[1]) if s else ("-", 0)
        print(f"  {folder.name[:24]:24} 사진 {len(scores)}장 · 가장 흔들린 항목 {worst[0]} {worst[1]:.2f}")

    rec = recommend(all_spreads)
    print(f"\n품질 미달로 뺀 사진: {skipped}장")
    print(f"추천 기준값 (95번째 백분위): {rec['threshold']:.2f} 단계")
    print("항목별:", json.dumps(rec["per_item_p95"], ensure_ascii=False))
    print("\n이 값으로 바꾸려면: shared/test-cases/judge.json의 threshold, 서버 CHANGE_THRESHOLD(app/logic.py), 앱 CHANGE_THRESHOLD(src/domain/judge.ts)를 같이 바꾼다.")


if __name__ == "__main__":
    main()
