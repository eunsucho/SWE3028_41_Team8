-- 폰 안 분석(ADR 0008): 분석 결과를 서버가 아니라 앱이 직접 쓴다.
-- 결과 열의 쓰기 권한을 로그인 사용자에게 연다. RLS("own observations")는 그대로라 본인 행만 바뀐다.
-- 소유자(user_id)·사진 경로·실험 결과(experiments.result)는 여전히 앱이 바꿀 수 없다.
grant insert (status) on public.observations to authenticated;
grant update (status, error_code, result, model_version, prev_observation_id, changes, condition_match)
  on public.observations to authenticated;
