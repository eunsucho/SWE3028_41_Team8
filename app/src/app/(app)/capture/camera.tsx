import { useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { ConnectStep } from '@/components/onboarding/ConnectStep';
import { PhotoStep } from '@/components/onboarding/PhotoStep';
import { PICK_MESSAGE, pickPhoto } from '@/capture/pickPhoto';
import { SPOT_ART } from '@/capture/spotArt';
import { CaptureModePicker } from '@/capture/SpotGuide';
import { mainSpot } from '@/capture/mainSpot';
import { isCaptureMode, MULTI_SPOT, SPOTS, spotIndex, spotShots, type CaptureMode, type SpotKey } from '@/capture/spots';
import { UsbCapture } from '@/capture/UsbCapture';
import { usbCameraSupported, useUsbDevices } from '@/capture/usbCamera';
import { soft } from '@/theme/tokens';

// 촬영은 USB 현미경으로만 한다 (폰 카메라 촬영은 2026-11-22에 뺐다). 현미경 화면은 src/capture/UsbCapture.tsx.
// USB 기능은 안드로이드 개발·APK 빌드에만 있다. Expo Go·iOS·웹에서는 찍어 둔 사진 올리기만 된다.
// 카메라 권한: 안드로이드는 USB 카메라를 열 때도 카메라 권한이 있어야 한다.
// 처음 들어오면 간편(고민 부위 1곳)·정밀(다섯 곳)을 고른다. 정밀은 자리마다 저장한다.
export default function Camera() {
  const { spot: spotParam, mode: modeParam } = useLocalSearchParams<{ spot?: string; mode?: string }>();
  // 지금 찍는 자리 순서 (0 = 정수리). 정밀은 순서대로, 간편은 고민 부위 한 곳(capture/mainSpot). 처음 들어오면 이전 촬영 사진을 비운다
  const given = spotParam != null && spotParam !== '';
  const base = Math.max(0, Math.min(SPOTS.length - 1, Number(spotParam) || 0));
  const [mode, setMode] = useState<CaptureMode | null>(
    !MULTI_SPOT ? 'quick' : isCaptureMode(modeParam) ? modeParam : base > 0 ? 'full' : null);
  const [quickKey, setQuickKey] = useState<SpotKey | null>(null);
  useEffect(() => { if (!given) mainSpot().then(setQuickKey); }, [given]);
  const spot = !given && mode === 'quick' && quickKey ? spotIndex(quickKey) : base;
  useEffect(() => {
    if (MULTI_SPOT && spot === 0) spotShots.reset();
  }, [spot]);
  const [permission, , readPermission] = useCameraPermissions();
  const devices = useUsbDevices(usbCameraSupported);
  const [busy, setBusy] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);

  // 찍거나 고른 사진은 먼저 두피 판정(capture/check)을 거친 뒤 다음 단계(감은 시간·습관 또는 다음 자리)로 간다
  const next = (uri: string) => router.replace({ pathname: '/capture/check', params: { uri, mode: mode ?? 'quick', spot: String(spot) } });

  /** 앨범에서 사진 한 장 고르기 (현미경 전용 앱으로 찍어 둔 사진 등). 고르면 촬영과 같은 다음 단계로 */
  async function pickFromLibrary() {
    if (busy) return;
    setBusy(true);
    setPickError(null);
    const r = await pickPhoto();
    setBusy(false);
    if (r.kind === 'picked') next(r.uri);
    else if (r.kind === 'denied' || r.kind === 'error') setPickError(PICK_MESSAGE[r.kind]);
  }

  if (!mode) {
    return <CaptureModePicker connected={usbCameraSupported ? devices.length > 0 : undefined} quickSpot={quickKey ?? 'crown'} onStart={setMode}
      onChangeSpot={() => router.push('/capture/where')} />;
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (!usbCameraSupported) return <PhotoStep onPicked={next} onBack={back} onSkip={() => router.replace('/')} />;
  if (!permission) return <View style={{ flex: 1, backgroundColor: soft.stage[0] }} />;
  if (!permission.granted) return <ConnectStep cta="촬영 시작" onReady={readPermission} onPhoto={pickFromLibrary} onBack={back} />;

  return <UsbCapture connected={devices.length > 0} message={pickError} onPickFromLibrary={pickFromLibrary} onCaptured={next}
    spot={MULTI_SPOT ? { name: SPOTS[spot].name, hint: SPOTS[spot].hint, index: spot, total: mode === 'full' ? SPOTS.length : 1, art: SPOT_ART[SPOTS[spot].key] } : undefined} />;
}
