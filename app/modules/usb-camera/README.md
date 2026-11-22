# usb-camera (안드로이드 전용 로컬 Expo 모듈)

USB 현미경(UVC 카메라)을 폰에 꽂으면 촬영 화면에 실시간으로 띄우고 찍는다.

- 네이티브: [UVCAndroid](https://github.com/shiyinghan/UVCAndroid) 1.0.13 (Apache-2.0, Maven Central). USB Host API로 카메라를 직접 연다. 폰이 USB 카메라를 일반 카메라로 인식하지 않아도(대부분의 폰) 동작한다
- JS: `src/capture/usbCamera.tsx` (`useUsbDevices`, `UsbCameraView`), 화면은 `src/app/(app)/capture/camera.tsx`
- Expo Go·iOS·웹에는 이 모듈이 없어서 USB 부분은 조용히 빠지고 폰 카메라만 보인다

## 확인하려면

1. 개발 빌드 APK 설치: `npx eas-cli@latest build -p android --profile development`
2. OTG 젠더로 USB 현미경을 꽂고 앱 → 촬영 화면
3. "USB 사용 허락" 창에서 허락 → 화면이 뜨면 셔터 → 감은 시간 → 분석 (찍은 사진과 같은 흐름)
4. 위쪽 "폰 카메라로 / USB 카메라로" 버튼으로 바꿀 수 있다

## 동작

| 상태(`onStatus`) | 화면 안내 |
|---|---|
| `searching` | USB 카메라를 찾는 중 |
| `permission` | USB 사용 허락을 눌러 달라 |
| `streaming` | 실시간 화면, 셔터 활성 |
| `denied` | 허락 안 함 → 뺐다 다시 꽂기 |
| `detached` / `closed` | 빠짐·끊김 |

- 연결 감지: 화면이 떠 있는 동안 1.5초마다 `getDevices()` (USB 연결 알림이 액티비티로만 오는 기기가 있어 목록을 직접 본다)
- 해상도: 카메라가 지원하는 크기 중 1080p 이하에서 가장 큰 MJPEG
- 사진: 앱 캐시 `usb-camera/*.jpg`, 미리보기와 같은 해상도
- 라이브러리가 붙이는 저장소·전경 서비스 권한은 `app.json` `blockedPermissions`로 뺐다

## 화면 (`src/capture/UsbCapture.tsx`) — 2026-11-22 실기기 테스트 반영

- **촬영은 USB 현미경으로만** 한다. 폰 카메라 촬영은 뺐다. 현미경이 없으면 "현미경을 연결해 주세요", Expo Go·iOS는 사진 올리기만
- 현미경 사진(640×480 등 직사각형)을 그대로 분석에 쓰므로 원형 가이드 없이 카메라 비율 그대로 보여 준다
- **자동 촬영은 없다.** 초점이 맞자마자 찍혀 위치를 못 잡았다. 사용자가 셔터나 현미경 Snap 버튼으로 찍는다
- **초점 안내**(`src/capture/focus.ts`): 숫자 대신 막대 + 문구(흐림 → 조금만 더 → "선명해요")
  - 선명도(라플라시안 분산)는 실측 선명 3000~5000이고 빨리 흔들려서, 지수 평균으로 부드럽게 하고 "이번 최고값" 대비 비율로 보여 준다
  - "선명해요" 조건: 평균 1500 이상 + 이번 최고값의 85% 이상 (75% 아래로 떨어져야 풀림, 깜빡임 방지)

## 현미경을 꽂았을 때 다른 앱이 먼저 뜨는 문제

- 안드로이드는 USB 기기를 꽂으면 그 기기를 처리하겠다고 등록한 앱을 띄운다. 앱이 다른 앱의 이 창을 막을 방법은 없다
- 그래서 두피로그도 등록한다 (`app.plugin.js` → MainActivity에 `USB_DEVICE_ATTACHED` + `res/xml/dupilog_uvc_filter.xml`, UVC 클래스 14)
- 꽂으면 고르는 창이 뜨고, **두피로그 + "항상"** 을 고르면 다음부터 바로 두피로그로 오고 USB 사용 허락도 따로 묻지 않는다
- 이미 다른 앱(예: USB Camera)을 "항상"으로 골라 뒀다면: 설정 → 애플리케이션 → 그 앱 → 기본으로 열기 → 기본값 지우기 (또는 그 앱 삭제)

## 아직 안 한 것

- 촬영 가이드 3단계 그림: 팀 현미경 사진에 배율 조절 부분 화살표
- 해상도 고르기, 노출·화이트밸런스 고정 (`getUVCControl()`)
