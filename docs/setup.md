# 설정 방법

데모 모드는 설정 없이 돌아간다. 아래는 실제 로그인·저장·분석을 연결하는 순서다.

## 0. 준비물

- Node.js **24 LTS** 권장 (지금 PC의 Node 25는 Expo/RN 지원 범위 밖이라 경고가 난다. 동작은 함)
- Python 3.12 이상 (`py` 명령)
- 휴대폰에 Expo Go

## 1. Supabase 프로젝트 만들기 (사람이 직접)

1. supabase.com 가입 → New project. 지역은 **Northeast Asia (Seoul)**.
2. SQL Editor에서 [supabase/migrations/0001_init.sql](../supabase/migrations/0001_init.sql) 전체를 붙여 넣고 실행.
   - 표 4개(profiles, experiments, observations, experiment_baselines), RLS, 비공개 버킷 `scalp`, Realtime이 한 번에 만들어진다.
3. Project Settings → API에서 세 값을 확인한다.
   - Project URL
   - `anon` public key → 앱에 넣는다
   - `service_role` key → **서버에만** 넣는다. 앱·Git·메신저에 절대 올리지 않는다.
4. Authentication → Providers → Email 켜기. 테스트 중에는 "Confirm email"을 꺼 두면 편하다.

## 2. 앱 환경 변수

`app/.env.example`을 `app/.env`로 복사하고 채운다.

```
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
EXPO_PUBLIC_MODEL_SERVER_URL=http://<PC의 내부 IP>:8000
```

두 Supabase 값이 비어 있으면 앱은 자동으로 데모 모드가 된다. 휴대폰에서 PC 서버에 붙으려면 `localhost`가 아니라 PC의 내부 IP(예: 192.168.0.12)를 써야 한다.

## 3. 모델 서버

```bash
cd server
py -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt
cp .env.example .env   # 아래 값 채우기
.venv/Scripts/python -m uvicorn app.main:app --env-file .env --host 0.0.0.0 --port 8000
```

`server/.env`

```
AUTH_MODE=supabase
REPO=supabase
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # 서버 전용
```

`AUTH_MODE=dev`, `REPO=memory`(기본값)이면 Supabase 없이 테스트용으로 돈다.

## 4. API 명세가 바뀌었을 때

서버 스키마(`server/app/schemas.py`)를 고쳤다면:

```bash
cd server && .venv/Scripts/python scripts/export_openapi.py   # shared/openapi.json 갱신
cd app && npm run gen:api                                     # 앱 타입 갱신
```

그리고 앱에서 `npm run typecheck`로 깨진 곳을 찾는다.

## 5. 웹에서 화면만 확인하기

`npx expo start --web`으로 브라우저에서도 열린다. 카메라는 웹에서 테스트하기 어렵기 때문에, 촬영 후 화면은 `/capture/tags?uri=<이미지 주소>`로 바로 들어가 확인한다(데모 모드는 새로고침하면 기록이 사라지므로 앱 안에서 이동해야 함).

## 6. 웹 데모 주소 다시 올리기

시연용 데모: https://dupilog--demo.expo.app (Expo 계정 eunsucho, 프로젝트 @eunsucho/dupilog)

```bash
cd app
set EXPO_PUBLIC_DEMO=1 && npx expo export --platform web --output-dir dist-demo
eas.cmd deploy --export-dir dist-demo --alias demo
```

브라우저가 옛 화면을 보여주면 주소 뒤에 `?v=2`처럼 아무 값을 붙여 새로고침한다.

## 7. 카카오 로그인 켜기 (사람이 직접, 15분)

앱 코드는 준비돼 있고 `EXPO_PUBLIC_KAKAO=1`일 때만 버튼이 보인다.

1. developers.kakao.com → 내 애플리케이션 → 애플리케이션 추가 (이름: 두피로그)
2. 앱 키의 **REST API 키**를 복사 (Supabase의 Client ID)
3. 제품 설정 → 카카오 로그인 → 활성화, **Redirect URI**에 추가:
   `https://uadosongjehhkfpjcawj.supabase.co/auth/v1/callback`
4. 카카오 로그인 → 보안 → **Client Secret** 생성, 활성화 상태 "사용함"
5. 동의항목: 닉네임(필수). 이메일은 비즈 앱 전환이 필요하니 테스트 단계에선 건너뛴다.
6. Supabase 대시보드 → Authentication → Sign In / Providers → **Kakao** 켜고 REST API 키·Client Secret 붙여 넣기. 이메일 없이 가입 허용 옵션이 있으면 켠다.
7. Supabase → Authentication → URL Configuration → **Redirect URLs**에 추가:
   - `dupilog://**` (설치형 앱)
   - `exp://**` (Expo Go 테스트)
   - 웹으로 실제판을 올리면 그 주소도
8. `app/.env`에 `EXPO_PUBLIC_KAKAO=1` 넣고 개발 서버 다시 시작

확인: 로그인 화면 노란 "카카오로 시작하기" → 카카오 동의 → 앱으로 돌아와 동의 화면.
