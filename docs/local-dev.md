# 내 PC에서 개발 서버 켜고 폰으로 보기

클라우드 빌드(EAS) 시간을 쓰지 않고, 코드를 고치면 폰 화면이 바로 바뀌게 하는 방법.
PC가 앱 코드를 폰으로 보내 주고(Metro 개발 서버), 폰의 Expo Go가 그걸 받아 그린다.

## 처음 한 번

1. PC에 Node.js가 있어야 한다 (nvm으로 깔았다면 그대로 됨)
2. 폰에 **Expo Go** 설치 (Play 스토어 / App Store). SDK 58을 지원하는 최신 버전이어야 한다
3. 폰과 PC를 **같은 와이파이**에 연결 (PC가 유선이어도 같은 공유기면 됨)

## 매번

1. 탐색기에서 `app/start-dev.cmd` 더블클릭
   - 처음이면 패키지 설치부터 해서 몇 분 걸림
   - 창에 PC 주소(예: 192.168.0.12)와 QR이 뜬다
2. 폰에서 QR 찍기
   - 안드로이드: Expo Go 앱 → Scan QR code
   - 아이폰: 기본 카메라로 찍고 뜨는 알림 누르기
3. 앱이 열리면 PC에서 코드 고치고 저장 → 폰이 1~2초 안에 바뀜 (Fast Refresh)

터미널로 켜고 싶으면 `app` 폴더에서:

```bash
npm run dev
```

창에서 쓰는 키: `r` 다시 불러오기, `j` 디버거, `w` 브라우저로 열기, `Ctrl+C` 끄기.

## 안 열릴 때

| 증상 | 할 일 |
| --- | --- |
| 폰에서 계속 로딩하다 "Could not connect" | Windows 방화벽이 막은 것. 처음 켤 때 뜬 창에서 **개인 네트워크 허용**을 눌렀는지 확인. 놓쳤으면 Windows 보안 → 방화벽 → "앱이 방화벽을 통과하도록 허용"에서 Node.js의 "개인" 칸 체크 |
| 와이파이가 "공용 네트워크"로 잡혀 있음 | Windows 설정 → 네트워크 → 해당 와이파이 → **개인 네트워크**로 바꾸기 |
| 학교·회사·카페 와이파이 | 기기끼리 연결을 막는 곳이 많다. `start-dev-tunnel.cmd`로 켜기 (인터넷을 거쳐 연결, 조금 느림. 처음엔 도구 설치를 물으면 y) |
| PC 주소가 여러 개 뜸 | 와이파이 어댑터 쪽(보통 192.168.x.x) 주소가 맞는 것. VPN을 켜 두었다면 끄기 |
| "Project is incompatible with this version of Expo Go" | 폰의 Expo Go를 최신으로 업데이트 |
| 화면이 이상하게 남아 있음 | 터미널에서 `Ctrl+C` 후 `npx expo start --lan --clear` |

## 알아 둘 것

- **분석은 흉내(mock) 결과로 나온다.** 실제 두피 모델(TFLite)은 Expo Go 안에서 못 돌아서, Expo Go에서는 자동으로 흉내 모델로 바뀐다 (`src/analysis/index.ts`). 화면·문구·흐름 확인용으로는 충분하다. 실제 모델 결과를 보려면 개발 빌드(APK)가 필요
- 로그인·기록 저장은 실제 Supabase 서버로 간다. 폰이 인터넷만 되면 됨
- PC를 끄거나 창을 닫으면 폰에서도 안 열린다. 팀원에게 계속 보여 줄 때만 `ui`에 push해서 EAS Update(preview 채널)로 내보낸다 → 이건 클라우드 빌드 시간을 쓴다 (무료 월 60분)
- 손님 웹 리포트 배포(`deploy-web.yml`)는 시간 아끼려고 자동 실행을 껐다. 필요할 때만:

```bash
npx eas-cli workflow:run .eas/workflows/deploy-web.yml
```
