# 인계: 미용실 모드 (2026-11-28)

다음 사람(또는 다음 Claude 세션)이 바로 이어서 할 수 있게 지금 상태를 적는다.
전체 앱 인계는 `docs/handoff.md`, 이 문서는 미용실 모드(ADR 0014)만.

## 한 줄 방향

개인 두피 기록 앱 → **미용실이 단골 손님 두피를 기록하고, 손님에게 리포트 링크를 보내는 서비스**.
인바디(측정 → 상담 → 재측정하러 재방문)를 미용실에 옮긴 구조. "기억은 기록이, 상담은 사진으로."

흐름: 매장에서 손님 전화번호 검색(S1) → 촬영·분석(기존 흐름) → 결과에서 디자이너 한 줄·다음 방문일 넣고 보내기(S2) → 손님은 링크로 설치 없이 웹 리포트(S3).

화면 시안: Figma 파일 `ytyyR6IlhusXSk6LbqF2L0`, 페이지 **18 미용실 모드 · 단골 관리 (11/28)** (S1·S2·문자 예시·S3).

## 브랜치

| 브랜치 | 상태 |
| --- | --- |
| `ui` | 기본. push하면 Expo 미리보기 업데이트(preview 채널)가 자동으로 나가서 팀원 폰에 바로 반영됨 |
| `feature/salon-web-report` | **이 작업.** `ui`(bb68bd9) 위 커밋 5개. 아직 `ui`에 안 합침, PR 없음 |
| `feature/salon-module` | **미용사 모듈(S1·S2).** `feature/salon-web-report`(cd22880) 위. 커밋 전 |
| `ui-polish` | 문구 정리 + 샴푸 찾기. 이미 `ui`에 합쳐짐 (지금 `ui` = `ui-polish`) |

커밋 규칙(사용자 요청): 작성자 `eunsucho <eunsucho@unc.edu>`, **Co-Authored-By·Claude-Session 줄 넣지 않음**. `ui`에 바로 올리지 말고 작업 브랜치 → 확인 → 합치기.

## 된 것

### 서버 (Supabase 프로젝트 `uadosongjehhkfpjcawj`, 이미 적용됨)

- `supabase/migrations/0011_salon_share.sql`
  - `salon_clients`: 매장 계정(owner_id)별 손님, 전화번호 숫자만, 동의 시각
  - `observations.client_id`: 매장에서 찍은 기록 → 손님
  - `report_shares`: 손님에게 보낸 링크. 토큰 22자 난수, 디자이너 말(300자), 다음 방문일, 예약 링크, 90일 만료, 취소, 열람 횟수
  - `shared_report(token)`: 토큰 하나 → 리포트에 필요한 것만 (전화번호·이름·user_id 안 줌). 같은 손님의 최근 12개 방문. service_role만 실행
- `supabase/migrations/0012_salon_send.sql`
  - `profiles.salon_name`, `profiles.designer_name` (매장 이름이 있으면 미용실 모드)
  - `send_salon_report(observation, phone, name, note, next_visit) → token`: 손님 저장(전화번호 기준) → 기록 묶기 → 링크 만들기. security definer, 호출한 사람 것만 다룸
  - 손님·공유 표는 직접 insert 불가 (select·일부 update만). authenticated는 `observations.client_id`를 직접 못 바꿈
- `supabase/functions/shared-report/index.ts`: `GET /functions/v1/shared-report?t=<토큰>` → JSON. 사진은 1시간 서명 주소, 저장 경로·히트맵은 안 줌. verify_jwt=false (로그인 없이). 배포본 v1과 같음
- 이 세 개는 원래 DB에만 있었고 저장소에 없던 것을 이 브랜치에서 옮겨 둠 (내용 동일)

### 앱 (브랜치 `feature/salon-web-report`)

- **S3 손님 웹 리포트** `app/src/app/r/[token].tsx`
  - `(app)` 그룹 밖이라 로그인 없이 열림. 경로 `/r/<토큰>`
  - 보낸 미용실·디자이너, 캐릭터·유형·한 줄 결과("처음보다 붉은기가 줄었어요"), 처음·이번 사진, 디자이너 말, 증상 오각형(비교 = 처음), 방문별 주목 증상 단계, 다음 방문 + 예약 버튼, 면책
  - 없거나 만료된 링크 / 연결 오류 화면
  - 자료: `app/src/data/sharedReport.ts`(fetch), `app/src/domain/sharedReport.ts`(요약 계산), 테스트 `app/src/domain/__tests__/sharedReport.test.ts`(9개)
- **증상 오각형** `app/src/components/report/SymptomRadar.tsx`: 상세 리포트(`report/[id].tsx`, 비교 = 지난번)와 웹 리포트 둘 다. 예전 막대(`SymptomLevels`)는 지움
- `app/src/data/config.ts`: Supabase 주소·공개 키를 따로 뺌 (앱과 웹 리포트가 같이 씀)
- `app/src/analysis/tfliteModel.web.ts`: 웹 빌드에 14MB 모델이 들어가지 않게 하는 자리 (웹에서는 분석 안 함)
- `app/.eas/workflows/deploy-web.yml`: Expo Hosting 자동 배포. `ui`에 올라오면 정식 주소, `feature/salon-web-report`면 미리보기 주소

### 확인한 것

- 타입 검사·린트 통과, 테스트 263개 통과 (S1·S2 작업 전 기준)
- `shared_report()`는 SQL로 불러 응답 모양 확인 (임시 공유 행 만들고 지움)
- 웹 리포트는 웹 빌드를 브라우저로 띄우고 서버 응답을 흉내 내서 확인 (콘솔 오류 없음)
- 클라우드 작업 환경에서는 `*.supabase.co`로 HTTP가 막혀 Edge Function을 직접 못 불러 봄 → **실제 링크로 한 번 열어 봐야 함**

## 진행 중 / 확인할 것

1. **웹 배포**: 첫 배포는 업로드 단계에서 실패("CDN firewall has aborted the upload with Bad Gateway"). 원인으로 보이는 .tflite를 웹 빌드에서 빼고(`30ee40c`) 다시 push해서 재배포가 돌았음 → expo.dev → dupilog → Workflows에서 "웹 리포트 올리기" 결과 확인. 또 실패하면 로그의 Deploy 단계를 볼 것. Hosting 서브도메인을 처음 한 번 정해야 할 수도 있음
2. 배포 주소가 정해지면 S2에서 만드는 링크 주소(`https://<주소>/r/<토큰>`)에 그 값을 써야 함 (아직 앱에 없음 → 아래 S2)

## S1·S2 (브랜치 `feature/salon-module`, 문자 업체 연결은 빼고)

### 데이터 계층
- `types.ts`: `Profile.salon_name·designer_name`, `Observation.client_id`, `SalonClient`·`SalonClientRow`·`ReportShare`·`SalonClientDetail`·`SalonSendInput`
- `supabaseBackend.ts`: `getProfile`에 두 칸, `listSalonClients()`(방문 수·마지막 방문, 최근 방문 순), `getSalonClient(id)`(손님 + 완료 기록 + 취소 안 된 보낸 링크), `sendSalonReport()` → `send_salon_report` RPC → 토큰
- `config.ts`: `WEB_URL` (`EXPO_PUBLIC_WEB_URL`, 기본 `https://dupilog.expo.app`). 웹에서 앱을 열었으면 그 주소로 링크를 만든다
- `state/salonVisit.ts`: S1에서 고른 손님을 촬영 끝날 때까지 기억(모듈 상태)

### 화면
- `salon/settings.tsx`: 매장 이름·디자이너 이름. 켜면 손님 찾기로
- `salon/index.tsx` (S1): 번호·이름으로 찾기, 손님 줄(이름·번호·방문 수·지난 방문 n일 전), 없는 번호면 "새 손님 찍기"
- `salon/client/[id].tsx` (S1): 손님 카드, 지난번 내가 남긴 말(가장 최근 공유의 designer_note), 두피 변화 사진 3장(유형 주목 증상 단계), 보낸 리포트 수·열람 수, "오늘 두피 찍기"
- `salon/send/[id].tsx` (S2): 번호·이름(기억해 둔 손님이면 미리 채움, 단골 번호면 이름 채움), 손님 화면과 같은 한 줄(`summarizeShared`), 처음/오늘 사진, 증상 세 줄, 디자이너 한 줄, 다음 방문 2·3·4주, 동의 체크(필수) → 보내기 → 완료 화면에서 보낼 글 + "손님에게 보내기 (카톡·문자)"(`Share.share`), 웹은 글 복사, 손님 화면 미리 보기
- 진입점: 마이 탭 "미용실 모드" 줄, 미용실 모드면 분석 뒤 S2로 바로(첫 체험 v3보다 먼저), 리포트에 "손님에게 보내기"
- 규칙·테스트: `domain/salonSend.ts`, `__tests__/salonSend.test.ts` (11개). 전체 273개·타입·린트 통과

### 아직 확인 못 한 것
- 로그인한 계정으로 S1 → 촬영 → S2 → 링크 → S3 한 바퀴 (실기기 또는 웹)
- 미용실 모드 계정의 홈·기록 탭에는 손님 기록이 섞여 보인다 (나누기는 다음 일)
- 동의는 지금 보낼 때 체크로 받는다. 촬영 전으로 옮길지 결정 필요

### 그다음
- 문자 발송: Twilio(빠른 시연) 또는 솔라피(국내 번호, Supabase SMS hook). 키는 채팅에 붙이지 말고 세션의 자격 증명 입력창으로
- 예약 링크(`booking_url`)를 매장 설정에서 받게 하기 (지금 RPC는 안 받음 → 0013에서 profiles에 칸 추가 + RPC에서 복사)
- 미용사 인터뷰 2~3명 (UT 준비 7번에 포함)

## 지킬 것

- "진단" 대신 "참고 기록". 면책 문구 유지
- 의약품 성분은 제품 목록·구매 링크 없이 약사 상담 안내만 (약사법)
- 손님 전화번호·사진 저장 = 손님 동의 필요 + 미용실과 처리 위탁 관계
- 측정 흔들림(±0.3)보다 작은 변화는 "좋아졌어요"로 말하지 않음
- service_role 키는 앱·저장소에 절대 두지 않음 (Edge Function 환경 변수에만)
