# 구조

## 화면 흐름

```
login ─▶ consent(필수 4개) ─▶ (tabs)
                               ├ 홈        : 촬영 버튼, 최근 결과 한 줄, 실험 모드 예고
                               ├ 기록      : 날짜·감은 시간·태그·결과 한 줄 목록
                               ├ 실험      : 11월 첫 주 구현 예정 (지금은 소개만)
                               └ 마이      : 계정, 비의료 고지, 로그아웃
홈 ─▶ capture/guide ─▶ capture/camera ─▶ capture/tags(감은 시간 필수 + 태그)
     ─▶ analyzing/[id] ─▶ report/[id]
                  └ 실패: 흐림·어두움/두피 아님 → 다시 찍기, 서버 오류·60초 초과 → 다시 시도
```

`src/app/(app)/_layout.tsx`가 문지기다. 로그인 안 했으면 login, 필수 동의 안 했으면 consent로 보낸다.

## 앱 코드 지도 (`app/src`)

| 폴더 | 역할 |
| --- | --- |
| `app/` | 화면(Expo Router). 파일 하나 = 화면 하나 |
| `components/` | 공통 UI(Text, Button, Card, Chip, SeverityBadge, Notice…), SVG 아이콘, 히트맵을 겹친 사진(`ScalpImage`) |
| `domain/` | 화면과 무관한 규칙: 판정(`judge.ts`), 리포트 문장(`report.ts`), 날짜 문구(`format.ts`), 항목 이름(`items.ts`) |
| `data/` | 백엔드. 화면은 `Backend` 인터페이스만 쓰고, 환경 변수에 따라 Supabase 또는 데모가 끼워진다 |
| `api/` | 모델 서버 호출 + `openapi.json`에서 자동 생성한 타입 |
| `state/` | 로그인 세션·프로필 |
| `theme/` | Figma 기본 디자인 시스템에서 옮긴 색·간격·글자 크기 |

## 앱–모델 서버 약속 (T1–T7)

| # | 약속 | 지금 구현 |
| --- | --- | --- |
| T1 | 분석은 비동기. `POST /v1/analyze`는 202만 주고, 결과는 DB에 쓴다 | `server/app/main.py`, 앱은 Realtime 구독 |
| T2 | 사진은 바이트가 아니라 Storage 경로로 넘긴다 `{user}/{obs}/original.jpg` | 서버가 경로가 요청자 폴더인지 확인(403/422) |
| T3 | 인증은 Supabase JWT. 서버가 `/auth/v1/user`로 확인 | `AUTH_MODE=supabase`. 테스트는 `dev:<uuid>` |
| T4 | 결과 칸(status, result, changes…)은 서버만 쓴다 | 컬럼 단위 권한(`0001_init.sql`) |
| T5 | 히트맵은 crop 영역 크기로 만들고, crop은 원본 픽셀 좌표 | `ScalpImage`가 화면 좌표로 바꿔 겹침 |
| T6 | 항목 키는 영어 snake_case, 한글 이름은 앱이 관리 | `domain/items.ts` |
| T7 | 실패 코드: `quality_low` / `not_scalp` / `server_error` | 분석 중 화면이 코드별로 안내 |

결과 JSON 모양은 `shared/openapi.json`의 `AnalysisResult`가 정답이다.

## 판정 규칙 (앱·서버 공통)

- 항목 점수 = 4단계 확률의 기대값 Σ(단계×확률), 0~3
- 지난 기록보다 0.3 넘게 낮아지면 좋아짐, 0.3 넘게 높아지면 나빠짐, 그 사이(경계 포함)는 그대로
- 감은 시간 차이가 6시간 이내여야 "같은 조건". 다르면 리포트에 경고를 띄운다
- 탈모는 참고 지표라 비교에서 뺀다

0.3과 6시간은 임시값이다. W12 통합 때 실제 모델의 흔들림(같은 두피 반복 촬영)을 보고 다시 정한다.

## 데이터

`observations` 한 행 = 촬영 한 번. 앱이 쓰는 칸: 사진 경로, 감은 시간, 태그, 실험 id. 서버가 쓰는 칸: 상태, 결과, 직전 기록 id, 변화, 조건 일치 여부. 표 정의는 [0001_init.sql](../supabase/migrations/0001_init.sql).
