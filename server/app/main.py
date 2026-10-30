"""두피로그 모델 서버. 실행: uvicorn app.main:app --reload"""
from __future__ import annotations

from fastapi import BackgroundTasks, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from .auth import AuthError, user_id_from_header
from .inference import Analyzer
from .model_base import load_analyzer
from .pipeline import process_observation
from .repo import InMemoryRepo, Repo, SupabaseRepo
from .schemas import AnalysisResult, AnalyzeAccepted, AnalyzeRequest
from .settings import Settings


def build_repo(settings: Settings) -> Repo:
    if settings.repo == "supabase":
        return SupabaseRepo(settings.supabase_url, settings.supabase_service_role_key, settings.storage_bucket)
    return InMemoryRepo()


def create_app(repo: Repo | None = None, analyzer: Analyzer | None = None, settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_env()
    repo = repo or build_repo(settings)
    analyzer = analyzer or load_analyzer(settings.analyzer)

    app = FastAPI(title="Dupilog model server", version="0.1.0",
                  description="촬영 사진을 분석해 결과를 DB에 기록한다. 결과는 observations 표에서 받는다.")
    # 웹 버전(브라우저)에서 부를 수 있게. 쿠키가 아니라 Bearer 토큰이라 출처를 넓게 열어도 된다
    app.add_middleware(CORSMiddleware, allow_origins=list(settings.cors_origins), allow_methods=["GET", "POST"],
                       allow_headers=["Authorization", "Content-Type"])

    @app.get("/healthz")
    def healthz() -> dict:
        return {"status": "ok", "model_version": analyzer.model_version, "auth_mode": settings.auth_mode}

    @app.post("/v1/analyze", status_code=status.HTTP_202_ACCEPTED, response_model=AnalyzeAccepted,
              responses={401: {"description": "로그인 필요"}, 403: {"description": "본인 기록이 아님"},
                         404: {"description": "관측 기록 없음"}, 422: {"description": "사진 경로 불일치"}})
    def analyze(req: AnalyzeRequest, background: BackgroundTasks,
                authorization: str | None = Header(default=None)) -> AnalyzeAccepted:
        try:
            user_id = user_id_from_header(authorization, settings)
        except AuthError as e:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(e)) from e

        obs = repo.get_observation(req.observation_id)
        if obs is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "observation not found")
        if obs.user_id != user_id or not req.image_path.startswith(f"{user_id}/"):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "not your observation")
        if obs.image_path != req.image_path:
            raise HTTPException(422, "image_path does not match observation")

        if obs.status in ("processing", "done"):  # 같은 요청이 다시 와도 재분석하지 않는다
            return AnalyzeAccepted(observation_id=obs.id, status=obs.status)

        repo.update_observation(obs.id, status="processing", error_code=None)
        background.add_task(process_observation, repo, analyzer, obs.id, settings.change_threshold)
        return AnalyzeAccepted(observation_id=obs.id, status="processing")

    # 앱 타입 생성용으로 결과 스키마도 OpenAPI에 노출한다
    @app.get("/v1/schema/analysis-result", response_model=AnalysisResult, include_in_schema=True,
             summary="(문서용) observations.result 열의 형식")
    def result_schema() -> AnalysisResult:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "documentation only")

    return app


app = create_app()
