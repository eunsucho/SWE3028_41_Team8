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

## 화면 (`src/capture/UsbCapture.tsx`)

- 현미경 사진(640×480 등 직사각형)을 그대로 분석에 쓰므로 원형 가이드 없이 카메라 비율 그대로 보여 준다
- 선명도 막대 + 안내 문구(은색 링을 돌려 초점 → 그대로 멈춰 주세요)
- **자동 촬영**(기본 켜짐): `onFrameStats`(0.15초마다 선명도=라플라시안 분산, 밝기) → `src/capture/autoCapture.ts`
  - 최소 선명도 150 이상 + 이번 촬영에서 본 최고 선명도의 85% 이상 + 그 상태로 0.8초 유지(값 출렁임 1.3배 이내)
  - 기준값은 팀 현미경 샘플 사진 한 장(선명 480, 살짝 흐림 213, 흐림 56)에서 잡았다. 실제 기기에서 다시 맞춘다
- 셔터, 현미경 몸통의 Snap 버튼(`onSnapButton`, UVC 버튼 신호를 보내는 기기만)으로도 찍는다
- 촬영 가이드 3·4단계는 USB 기능이 들어 있는 빌드에서 현미경용(은색 링으로 초점, 멈추면 자동 촬영)으로 바뀐다

## 아직 안 한 것

- 실제 기기로 자동 촬영 기준값 맞추기
- 해상도 고르기, 노출·화이트밸런스 고정 (`getUVCControl()`)
