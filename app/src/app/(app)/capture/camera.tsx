import { useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, useWindowDimensions, View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { PICK_MESSAGE, pickPhoto } from '@/capture/pickPhoto';
import { SPOT_ART } from '@/capture/spotArt';
import { CaptureModePicker } from '@/capture/SpotGuide';
import { isCaptureMode, MULTI_SPOT, SPOTS, spotShots, type CaptureMode } from '@/capture/spots';
import { UsbCapture } from '@/capture/UsbCapture';
import { usbCameraSupported, useUsbDevices } from '@/capture/usbCamera';
import { color, space } from '@/theme/tokens';

// 촬영은 USB 현미경으로만 한다 (폰 카메라 촬영은 2026-11-22에 뺐다). 현미경 화면은 src/capture/UsbCapture.tsx.
// USB 기능은 안드로이드 개발·APK 빌드에만 있다. Expo Go·iOS·웹에서는 찍어 둔 사진 올리기만 된다.
// 카메라 권한: 안드로이드는 USB 카메라를 열 때도 카메라 권한이 있어야 한다.
// 처음 들어오면 간편(정수리 1곳)·정밀(다섯 곳)을 고른다 (Figma 19쪽 C0 380:73). 저장은 둘 다 정수리 한 장.
export default function Camera() {
  const { spot: spotParam, mode: modeParam } = useLocalSearchParams<{ spot?: string; mode?: string }>();
  // 여러 자리 촬영: 지금 찍는 자리 순서 (0 = 정수리). 처음 들어오면 이전 촬영 사진을 비운다
  const spot = Math.max(0, Math.min(SPOTS.length - 1, Number(spotParam) || 0));
  const [mode, setMode] = useState<CaptureMode | null>(
    !MULTI_SPOT ? 'quick' : isCaptureMode(modeParam) ? modeParam : spot > 0 ? 'full' : null);
  const { width } = useWindowDimensions();
  useEffect(() => {
    if (MULTI_SPOT && spot === 0) spotShots.reset();
  }, [spot]);
  const [permission, requestPermission] = useCameraPermissions();
  const devices = useUsbDevices(usbCameraSupported);
  const [busy, setBusy] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);

  const next = (uri: string) => {
    if (mode !== 'full') return router.replace({ pathname: '/capture/tags', params: { uri } });
    spotShots.set(spot, uri);
    router.replace({ pathname: '/capture/spot', params: { done: String(spot + 1) } });
  };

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
    return <CaptureModePicker connected={usbCameraSupported ? devices.length > 0 : undefined} width={width - space.lg * 2} onStart={setMode} />;
  }

  if (!usbCameraSupported) {
    return (
      <Screen footer={<Button label="찍어 둔 사진 올리기" icon="image" onPress={pickFromLibrary} loading={busy} />}>
        <View style={{ height: space.xxxl }} />
        <Text variant="title1">{'현미경 촬영은\n 안드로이드 앱에서만 가능해요'}</Text>
        <Text>여기서는 USB 현미경을 연결할 수 없어요. 현미경으로 찍어 둔 사진을 올려 주세요.</Text>
        {pickError && <Text variant="caption" color={color.text.danger}>{pickError}</Text>}
        <Button variant="ghost" label="나중에 할게요" onPress={() => router.back()} />
      </Screen>
    );
  }

  if (!permission) return <View style={{ flex: 1, backgroundColor: '#000' }} />;

  if (!permission.granted) {
    return (
      <Screen footer={
        permission.canAskAgain
          ? <Button label="카메라 허용하기" onPress={requestPermission} />
          : <Button label="설정에서 허용하기" onPress={() => Linking.openSettings()} />
      }>
        <View style={{ height: space.xxxl }} />
        <Text variant="title1">{'현미경 화면을 보려면\n카메라 권한이 필요해요'}</Text>
        <Text>안드로이드는 USB 현미경을 카메라로 인식해요. 사진은 분석과 내 기록에만 써요.</Text>
        <Button variant="secondary" label="찍어 둔 사진 올리기" icon="image" onPress={pickFromLibrary} />
        {pickError && <Text variant="caption" color={color.text.danger}>{pickError}</Text>}
        <Button variant="ghost" label="나중에 할게요" onPress={() => router.back()} />
      </Screen>
    );
  }

  return <UsbCapture connected={devices.length > 0} message={pickError} onPickFromLibrary={pickFromLibrary} onCaptured={next}
    spot={MULTI_SPOT ? { name: SPOTS[spot].name, hint: SPOTS[spot].hint, index: spot, total: mode === 'full' ? SPOTS.length : 1, art: SPOT_ART[SPOTS[spot].key] } : undefined} />;
}
