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

## 아직 안 한 것

- 초점이 맞으면 자동으로 찍기 (프레임 콜백 `setFrameCallback`으로 선명도를 재면 된다)
- 해상도 고르기, 노출·화이트밸런스 고정 (`getUVCControl()`)
