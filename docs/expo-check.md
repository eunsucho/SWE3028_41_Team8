# 넘기기 전에 Expo Go로 확인하기

`ui` 브랜치의 앱을 휴대폰(Expo Go)으로 직접 눌러 보는 순서.

## 폰만으로 보기 (PC 없이, 아이폰 가능)

새 버전은 사람이 올린다. 12월 2일부터 자동 업데이트를 껐다. `app` 폴더에서 `npx eas-cli workflow:run .eas/workflows/preview-update.yml`을 실행한다.

**늘 최신 버전이 열리는 고정 링크** (업데이트마다 바뀌지 않는다)

- PC에서 이 주소를 열면 QR이 나온다 → 아이폰 기본 카메라로 찍기 → Expo Go에서 열림
  `https://qr.expo.dev/eas-update?slug=exp&projectId=395a4f65-1927-4117-b6d5-fb42851be941&runtimeVersion=1.0.0&channel=preview`
- 아이폰만 있을 때: 아래 주소를 복사해 사파리 주소창에 붙여 넣고 이동 → "Expo Go에서 열기"
  `exp://u.expo.dev/395a4f65-1927-4117-b6d5-fb42851be941?channel-name=preview&runtime-version=1.0.0`

새 버전이 올라오면 Expo Go에서 앱을 껐다 켜면 받는다 (안 되면 한 번 더). `app.json`의 `version`을 올리면 위 링크의 `runtime-version`도 같이 바꾼다.

처음 한 번 설정 (expo.dev):
- 프로젝트 설정 → **GitHub** → 저장소 `eunsucho/SWE3028_41_Team8`(예전 이름 dupilog) 연결, 기준 폴더(Base directory) `app`
- **Environment variables** → `preview` 환경에 `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY` (값은 `app/.env`와 같게, 공개 값이라 Plain text로 둬도 된다)

## PC에서 켜서 보기

### 0. (선택) Supabase에 성분·제품 표 만들기

안 해도 앱은 돈다(앱에 넣어 둔 예비본을 쓴다). 표에서 추천을 바꿔 보고 싶을 때만:

1. supabase.com → 프로젝트 **dupilog** → **SQL Editor** → New query
2. `supabase/migrations/0005_catalog.sql` 전부 붙여 넣고 Run
3. 새 쿼리에 `supabase/migrations/0006_catalog_seed.sql` 전부 붙여 넣고 Run
4. Table Editor → `recommendations`에서 문구 하나를 바꾼 뒤 앱을 껐다 켜면 해보기 탭 문구가 바뀐다

### 1. PC에서 최신 코드 받기

PC의 dupilog 폴더에서 (명령 프롬프트 또는 PowerShell):

```bash
git checkout ui
```

```bash
git pull
```

```bash
cd app && npm install
```

`app/.env`가 이미 있으면 그대로 쓴다. 없으면 `.env.example`을 복사해 Supabase 주소와 키 두 줄을 채운다.

### 2. 켜기

`app/start-dev.cmd` 더블클릭 (또는 `cd app` 후 `npx expo start`).

- 휴대폰과 PC가 **같은 와이파이**여야 한다.
- 휴대폰 Expo Go 앱으로 QR 찍기. Expo Go가 SDK 58용인지 확인(스토어에서 최신으로 업데이트).
- 회사·학교 와이파이처럼 연결이 안 되면 `npx expo start --tunnel`.

## 3. 눌러 볼 것

| # | 할 일 | 확인할 것 |
| --- | --- | --- |
| 1 | 로그인 → 동의 | 동의 4개를 다 골라야 버튼이 켜진다 |
| 2 | 홈 | 캐릭터가 숨 쉬듯 움직이고, 누르면 통 튄다 |
| 3 | 가운데 카메라 → 가이드 4장 | 건너뛰기가 된다 |
| 4 | 카메라 | 렌즈를 대고 셔터 한 번, 조명 켜기 |
| 5 | 찍은 뒤 | "잘 찍었어요", 감은 시간 골라야 "결과 보기"가 켜진다 |
| 6 | 결과 | 한 줄 제목, 증상 5가지, 사진 상태·판단 확신, 두피 타입 8줄(펼치기) |
| 7 | 해보기 → 새로 해보기 → 습관 | 할 일 3단계 노란 칸 |
| 8 | 해보기 상세 → 사진 탭 | 기록 2개 이상이면 "겹쳐서 비교하기" → 손잡이를 밀어 본다 |
| 9 | 마이 → 기록 요약 만들기 | 공유하기를 누르면 메신저로 글이 나간다 |
| 10 | 성분 탭 | 성분 눌러서 상세 |

**Expo Go에서는 결과 숫자가 가짜 모델이 낸 값**이라 사진 내용과 상관없다. 화면 흐름과 문구만 본다.

## 4. 이상하면

- 화면이 빨갛게 오류: 그 화면을 캡처해서 보내 준다.
- "Supabase 값이 없어요" 류 오류: `app/.env` 확인.
- 카메라가 까맣다: 휴대폰 설정 → Expo Go → 카메라 허용.
