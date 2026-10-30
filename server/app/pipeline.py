"""관측 1건 처리: 사진 읽기 → 분석 → 히트맵 저장 → 이전 기록과 비교 → DB 기록."""
from __future__ import annotations

import logging
import posixpath

from .inference import Analyzer
from .logic import condition_match, judge_change
from .repo import Repo
from .schemas import AnalysisResult

log = logging.getLogger(__name__)


def process_observation(repo: Repo, analyzer: Analyzer, observation_id: str, threshold: float) -> None:
    obs = repo.get_observation(observation_id)
    if obs is None:
        return
    try:
        output = analyzer.analyze(repo.download(obs.image_path))
        result = output.result
        if result.status != "ok":
            repo.update_observation(observation_id, status="error", error_code=result.status,
                                    result=result.model_dump(mode="json"), model_version=result.model_version)
            return

        folder = posixpath.dirname(obs.image_path)
        for item, png in output.heatmaps.items():
            path = f"{folder}/heatmap_{item}.png"
            repo.upload(path, png, "image/png")
            result.heatmaps[item] = path  # type: ignore[index]

        changes: dict[str, str] = {}
        cond = None
        prev = repo.get_previous_done(obs.user_id, obs.created_at)
        if prev and prev.result:
            prev_result = AnalysisResult.model_validate(prev.result)
            for key, cur in result.items.items():
                if cur.reference_only or key not in prev_result.items:
                    continue
                changes[key] = judge_change(prev_result.items[key].expected, cur.expected, threshold)
            cond = condition_match(prev.washed_hours_ago, obs.washed_hours_ago)

        repo.update_observation(observation_id, status="done", error_code=None,
                                result=result.model_dump(mode="json"), model_version=result.model_version,
                                prev_observation_id=prev.id if prev else None, changes=changes,
                                condition_match=cond)
    except Exception:  # 어떤 실패든 앱이 "분석 중"에 갇히지 않도록 error로 남긴다
        log.exception("analysis failed for %s", observation_id)
        repo.update_observation(observation_id, status="error", error_code="server_error")
