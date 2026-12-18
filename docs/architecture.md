# 구조

## 화면 흐름

```
login ─▶ consent(필수 4개) ─▶ 첫 체험 또는 (tabs)

첫 체험: onboarding/meet ─▶ name ─▶ born ─▶ device(현미경이 있나) ─▶ capture/where(찍을 자리)
         ├ 있음: connect ─▶ capture/guide ─▶ 촬영
         └ 없음: photo(사진 올리기) ─▶ 사진 확인
         분석이 끝나면 result/[id] ─▶ concern ─▶ shampoo ─▶ match ─▶ experiments/new

(tabs)   홈 · 상세 · [찍기] · 성분 · 마이

촬영:    capture/camera(간편 1곳 / 정밀 5곳) ─▶ check ─▶ tags(감은 시간) ─▶ analyzing/[id]
         정밀은 check 다음에 capture/spot에서 다음 자리로 간다
         두 번째 기록부터 receipt/[id] ─▶ report/[id]

쓰는 제품: experiments/new(바꾼 것 알려주기) ─▶ experiments/[id](바꾼 날부터의 변화)
그 밖:     records(전체 기록) · compare(겹쳐 비교) · shampoos · ingredient/[key] · summary · r/[token](웹 리포트)
```

`src/app/(app)/_layout.tsx`가 문지기다. 로그인 안 했으면 login, 필수 동의 안 했으면 consent로 보낸다.

## 앱 코드 지도 (`app/src`)

| 폴더 | 역할 |
| --- | --- |
| `app/` | 화면(Expo Router). 파일 하나 = 화면 하나 |
| `components/` | 공통 UI(Text, Button, Card, Chip, SeverityBadge, Notice…), SVG 아이콘, 히트맵을 겹친 사진(`ScalpImage`) |
| `domain/` | 화면과 무관한 규칙: 판정(`judge.ts`), 리포트 문장(`report.ts`), 날짜 문구(`format.ts`), 항목 이름(`items.ts`) |
| `data/` | 백엔드. 화면은 `Backend` 인터페이스만 쓰고, Supabase 백엔드 하나만 있다 (데모 백엔드는 2026-11-17에 없앰) |
| `analysis/` | **폰 안 분석**: 품질 검사(`quality.ts`), 실제 모델(`tfliteModel.ts`, Expo Go와 웹은 `model.ts`의 가짜 모델), 결과 형식(`result.ts`), 직전 비교(`compare.ts`), 처리 순서(`pipeline.ts`) |
| `api/` | (예비) 모델 서버 호출 + `openapi.json`에서 자동 생성한 타입 |
| `state/` | 로그인 세션·프로필 |
| `theme/` | Figma 기본 디자인 시스템에서 옮긴 색·간격·글자 크기 |

## 분석 위치 (ADR 0008)

기본은 **폰 안 분석**: 사진 업로드 → 기록 행 생성 → 폰에서 품질 검사·모델·비교 → 결과를 DB에 직접 씀 → 분석 중 화면은 Realtime으로 받음.
`EXPO_PUBLIC_ANALYSIS=server`면 아래 서버 약속대로 동작한다(예비). 규칙은 양쪽이 같다.

## 앱–모델 서버 약속 (T1–T7, 예비 서버 모드)

| # | 약속 | 지금 구현 |
| --- | --- | --- |
| T1 | 분석은 비동기. `POST /v1/analyze`는 202만 주고, 결과는 DB에 쓴다 | `server/app/main.py`, 앱은 Realtime 구독 |
| T2 | 사진은 바이트가 아니라 Storage 경로로 넘긴다 `{user}/{obs}/original.jpg` | 서버가 경로가 요청자 폴더인지 확인(403/422) |
| T3 | 인증은 Supabase JWT. 서버가 `/auth/v1/user`로 확인 | `AUTH_MODE=supabase`. 테스트는 `dev:<uuid>` |
| T4 | 결과 칸(status, result, changes…)은 서버만 쓴다 → 폰 안 분석부터 앱도 본인 행에 쓴다 | 컬럼 단위 권한(`0001_init.sql`, `0004_on_device.sql`) |
| T5 | 히트맵은 crop 영역 크기로 만들고, crop은 원본 픽셀 좌표 | `ScalpImage`가 화면 좌표로 바꿔 겹침 |
| T6 | 항목 키는 영어 snake_case, 한글 이름은 앱이 관리 | `domain/items.ts` |
| T7 | 실패 코드: `quality_low` / `not_scalp` / `server_error` | 분석 중 화면이 코드별로 안내 |

결과 JSON 모양은 `shared/openapi.json`의 `AnalysisResult`가 정답이다.

## 화면에 보이는 단위: 두피 타입 8종 (`app/src/domain/scalpDegree.ts`)

모델·서버·DB는 6개 증상 단계를 다룬다. 화면·비교·실험·인사이트는 앱이 계산한 **타입별 정도(0~3)** 8줄로 본다. 지난 기록과의 비교도 앱이 두 결과로 다시 계산한다(DB의 `changes`는 증상 기준 원본으로 남음).

확률 → 기대값 → 대표 타입·8줄 정도 → 단계 이름·비교까지의 **식, 반올림, 기준값 전체는 [screen-metrics.md](screen-metrics.md)**.

## 판정 규칙 (앱·서버 공통)

- 항목 점수 = 4단계 확률의 기대값 Σ(단계×확률), 0~3
- 지난 기록보다 0.3 넘게 낮아지면 좋아짐, 0.3 넘게 높아지면 나빠짐, 그 사이(경계 포함)는 그대로
- 감은 시간 차이가 6시간 이내여야 "같은 조건". 다르면 리포트에 경고를 띄운다
- 탈모는 참고 지표라 비교에서 뺀다

0.3과 6시간은 임시값이다. W12 통합 때 실제 모델의 흔들림(같은 두피 반복 촬영)을 보고 다시 정한다.

## 데이터

`observations` 한 행 = 촬영 한 번. 앱이 쓰는 칸: 사진 경로, 감은 시간, 태그, 실험 id. 서버가 쓰는 칸: 상태, 결과, 직전 기록 id, 변화, 조건 일치 여부. 표 정의는 [0001_init.sql](../supabase/migrations/0001_init.sql).

## 쓰는 제품 비교 규칙 (`app/src/domain/experiment.ts`)

"바꾼 뒤 몇 주, 시작할 때와 비교해 무엇이 달라졌나"를 근거와 함께 보여준다. 결과는 DB에 저장하지 않고 기록에서 매번 계산한다.

| 단계 | 규칙 |
| --- | --- |
| 기준 | 시작일까지 7일 안에서 가장 최근 기록. 없으면 시작한 뒤 첫 기록 ([ADR 0011](adr/0011-one-capture-experiment-as-period.md)) |
| 흔들림 | 0.3. 기준 사진 2장으로 시작한 예전 기록만 두 장의 차이(0.3~1)를 쓴다 |
| 같은 조건 | 기준 기록과 감은 시간 차이 6시간 이내인 기록만 비교. 나머지는 "조건 달라 뺌"으로 목록에 남김 |
| 현재 | 같은 조건 기록 중 **최근 2번 평균** (한 장의 우연을 줄임) |
| 판정 | 현재 − 기준이 흔들림보다 크면 나빠짐, −흔들림보다 작으면 좋아짐 |
| 믿을 만함 | 같은 조건 기록 3번부터. 그 전엔 결과와 함께 "아직 판단이 일러요" |

촬영일 알림: 실험 촬영 요일마다 저녁 8시 로컬 알림 (`app/src/notifications/reminders.ts`). 실험을 끝내거나 알림을 끄면 모두 취소.

## 태그 인사이트 (`app/src/domain/insights.ts`)

태그(음주·수면 부족 등)가 붙은 날과 아닌 날의 항목 평균을 비교해, 차이가 0.5단계 이상인 항목을 "경향"으로 보여준다. 양쪽 모두 기록 2번 이상일 때만. 원인이 아니라 같이 나타난 경향이라고 화면에 적는다.

## 모델 연결 자리

- 폰(기본): `app/src/analysis/model.ts`의 `DeviceModel.predict` 하나. 앱은 `TfliteScalpModel`, Expo Go와 웹은 `MockDeviceModel`.
- 서버(예비): `server/app/model_base.py`의 `ProbabilityModel.predict_probs(crop)` 하나.

모델을 바꿀 때는 [model-integration.md](model-integration.md)를 본다.
