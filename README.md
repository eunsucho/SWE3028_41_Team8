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
| [docs/](docs) | 인계 문서, 설정 방법, 계산식, 결정 기록(ADR) | |

## 팀원 시작하기

1. **폰으로 앱 보기** (설치·PC 필요 없음): 휴대폰에 Expo Go를 깔고, 아래 주소를 사파리(안드로이드는 크롬) 주소창에 붙여 넣어 "Expo Go에서 열기". 늘 `ui` 브랜치의 최신 버전이 열린다.
   `exp://u.expo.dev/395a4f65-1927-4117-b6d5-fb42851be941?channel-name=preview&runtime-version=1.0.0`
2. **브랜치**
   - `ui`: 기본 브랜치. **여기에 올라오면 2~3분 뒤 위 링크에 자동 반영**된다 (`app/.eas/workflows/preview-update.yml`)
   - 작업은 각자 브랜치에서 하고, 확인 후 PR로 `ui`에 합친다 (깨진 코드가 `ui`에 들어가면 모두의 링크가 같이 깨진다)
   - `feature/three-shot-median`: 한 번 촬영에 3장 찍는 방식. 보류 중 (ADR 0010)
3. **PC에서 고치면서 보기**

```bash
cd app && npm install && npx expo start
```

   `.env` 없이 바로 켜진다 (Supabase 공개 주소·키가 앱 기본값). 휴대폰 Expo Go로 QR을 찍거나 `w`로 브라우저. 코드를 저장하면 바로 바뀐다.

4. **먼저 읽을 문서**: [인계 문서](docs/handoff.md) → [구조 그림·계산](docs/screen-metrics.md) → [모델 연결 가이드](docs/model-integration.md)

## 한 장 요약: 사진 한 장이 결과가 되기까지

```
앱 ─① 사진 업로드──▶ Supabase Storage (scalp/{user}/{obs}/original.jpg)
앱 ─② 기록 행 생성─▶ Supabase DB (observations, status=uploaded)
앱 ─③ 폰 안에서 분석: 품질 검사 → AI 모델(지금은 가짜) → 6항목 확률 → 두피 타입
앱 ─④ 결과 저장────▶ DB (status=done, result)
앱 ─⑤ 화면에서 매번 계산: 증상 5가지·판정 말·점수·문장, 유형별 추천(Supabase 카탈로그 표)
```

분석은 폰 안에서 한다(ADR 0008). `EXPO_PUBLIC_ANALYSIS=server`로 바꾸면 모델 서버(`server/`)가 대신 분석한다. 자세한 건 [docs/handoff.md](docs/handoff.md).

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
