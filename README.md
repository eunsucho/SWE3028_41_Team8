# 두피로그

스마트폰 현미경으로 두피를 찍으면 AI가 6개 항목(미세각질·피지과다·모낭사이홍반·모낭홍반/농포·비듬·탈모)을 4단계로 보고, **지난 기록과 비교해 무엇이 달라졌는지** 알려주는 앱이다. 의료 진단이 아니라 자기 관찰 기록이다.

> 핵심 경험: "샴푸를 바꾼 지 4주 뒤, 내 두피에서 무엇이 달라졌는지 근거와 함께 안다."

## 폴더 구조

| 폴더 | 내용 | 담당 |
| --- | --- | --- |
| [app/](app) | React Native(Expo) 앱. 화면은 `app/src/app/` | 조은수 |
| [server/](server) | FastAPI 모델 서버. 지금은 가짜 분석기(MockAnalyzer) | 비전 AI 팀이 실제 모델로 교체 |
| [supabase/](supabase) | DB 표·권한(RLS)·사진 저장소 설정 SQL | 조은수 |
| [shared/](shared) | 앱과 서버가 같이 쓰는 약속: API 명세(`openapi.json`), 판정·두피 타입·화면 값 테스트 케이스(`test-cases/`) | 공동 |
| [docs/](docs) | 설정 방법, 구조 설명, 결정 기록(ADR) | |

## 한 장 요약: 사진 한 장이 결과가 되기까지

```
앱 ─① 사진 업로드──▶ Supabase Storage (scalp/{user}/{obs}/original.jpg)
앱 ─② 기록 행 생성─▶ Supabase DB (observations, status=uploaded)
앱 ─③ 분석 요청────▶ 모델 서버 POST /v1/analyze  → 202 바로 응답
                      모델 서버: 사진 다운로드 → 품질 검사 → 6항목 분석 → 지난 기록과 비교
                      모델 서버 ─④ 결과 저장─▶ DB (status=done, result, changes)
앱 ◀─⑤ 실시간 알림── DB 변경(Realtime) → 리포트 화면
```

결과는 **서버만** 쓸 수 있다(앱은 읽기만). 자세한 건 [docs/architecture.md](docs/architecture.md).

## 빠르게 실행해 보기

`app/.env`에 Supabase 주소와 키가 있어야 켜진다(데모 모드는 2026-11-17에 없앴다). 설정은 [docs/setup.md](docs/setup.md).

```bash
cd app && npm install && npx expo start
```

휴대폰에 Expo Go를 설치하고 QR을 찍으면 열린다. 윈도우에서는 `app/start-dev.cmd`를 더블클릭해도 된다.

## 테스트

```bash
cd app && npm test            # 앱: 판정 규칙·문구 (Jest)
cd server && .venv/Scripts/python -m pytest   # 서버: API·파이프라인·판정 규칙 (pytest)
```

판정 규칙(기대값, 좋아짐/나빠짐 기준 0.3, 감은 시간 6시간 이내 비교), 두피 타입, 모델 확률 → 화면 값은 `shared/test-cases/`의 같은 케이스 파일을 앱과 서버가 함께 통과해야 한다. 식은 [docs/screen-metrics.md](docs/screen-metrics.md).

## 문서

- [폰으로 확인하기](docs/expo-check.md): Expo Go로 넘기기 전 눌러 볼 순서
- **[인계 문서](docs/handoff.md): APK 빌드, 전체 화면·상태, 입력 → 화면 계산, 한 사례 끝까지 (먼저 읽기)**
- [설정 방법](docs/setup.md): Supabase 만들기, 환경 변수, 서버 실행
- [구조](docs/architecture.md): 화면 흐름, 데이터, 앱–서버 약속(T1–T7)
- [화면 수치 계산 명세](docs/screen-metrics.md): 모델 확률이 화면의 두피 타입·정도·비교가 되는 식 (비전 팀용)
- [모델 연결 가이드](docs/model-integration.md): 비전 팀이 모델을 끼우는 방법
- [결정 기록](docs/adr): 왜 이렇게 만들었는지
- [변경 기록](CHANGELOG.md)
