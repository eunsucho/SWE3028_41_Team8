import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Button, Screen, Text } from '@/components/ui';
import { PICK_MESSAGE, pickPhoto } from '@/capture/pickPhoto';
import { USB_STATUS_TEXT, UsbCameraView, useUsbDevices, type UsbCameraHandle, type UsbStatus } from '@/capture/usbCamera';
import { backend } from '@/data';
import { pickLargestPictureSize } from '@/domain/camera';
import { color, palette, space } from '@/theme/tokens';

// 폰 카메라는 expo-camera. USB 현미경(UVC)이 꽂혀 있으면 자동으로 USB 화면으로 바꾼다 (안드로이드 개발·APK 빌드만, src/capture/usbCamera.tsx).
export default function Camera() {
  const params = useLocalSearchParams<{ experimentId?: string; baseline?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const ref = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [torch, setTorch] = useState(false);
  const [pictureSize, setPictureSize] = useState<string | undefined>();
  const web = Platform.OS === 'web';

  // USB 카메라: 꽂혀 있으면 기본으로 USB 화면, 사용자가 '폰 카메라'를 고르면 폰 카메라
  const usbDevices = useUsbDevices();
  const usbRef = useRef<UsbCameraHandle>(null);
  const [usbStatus, setUsbStatus] = useState<UsbStatus>('searching');
  const [preferPhone, setPreferPhone] = useState(false);
  const useUsb = usbDevices.length > 0 && !preferPhone;
  const canShoot = useUsb ? usbStatus === 'streaming' : ready;

  // 가장 선명한 사진 크기로 찍는다 (기본값은 기기에 따라 낮을 수 있음)
  async function onReady() {
    setReady(true);
    if (web || !ref.current) return;
    const sizes = await ref.current.getAvailablePictureSizesAsync().catch(() => [] as string[]);
    setPictureSize(pickLargestPictureSize(sizes));
  }

  const [pickError, setPickError] = useState<string | null>(null);

  /** 앨범에서 사진 한 장 고르기 (현미경 앱·USB 카메라로 찍어 둔 사진 등). 고르면 촬영과 같은 다음 단계로 */
  async function pickFromLibrary() {
    if (busy) return;
    setBusy(true);
    setPickError(null);
    const r = await pickPhoto();
    setBusy(false);
    if (r.kind === 'picked') router.replace({ pathname: '/capture/tags', params: { ...params, uri: r.uri } });
    else if (r.kind === 'denied' || r.kind === 'error') setPickError(PICK_MESSAGE[r.kind]);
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
        <Text variant="title1">{'두피를 찍으려면\n카메라가 필요해요'}</Text>
        <Text color={color.text.secondary}>사진은 분석과 내 기록에만 쓰여요.</Text>
        <Button variant="secondary" label="앨범에서 사진 올리기" icon="image" onPress={pickFromLibrary} />
        {pickError && <Text variant="caption" color={color.text.danger}>{pickError}</Text>}
        <Button variant="ghost" label="나중에 할게요" onPress={() => router.back()} />
      </Screen>
    );
  }

  async function shoot() {
    if (!canShoot || busy) return;
    setBusy(true);
    setPickError(null);
    try {
      const photo = useUsb
        ? await usbRef.current?.takePicture()
        : await ref.current?.takePictureAsync({ quality: 1 });
      if (!photo) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      backend.track('photo_taken', { source: useUsb ? 'usb' : 'phone' });
      router.replace({ pathname: '/capture/tags', params: { ...params, uri: photo.uri } });
    } catch {
      setPickError('사진을 찍지 못했어요. 다시 눌러 주세요');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {useUsb ? (
        <UsbCameraView ref={usbRef} style={StyleSheet.absoluteFill}
          onStatus={setUsbStatus} onError={() => setUsbStatus('closed')} />
      ) : (
        <CameraView ref={ref} style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} pictureSize={pictureSize} onCameraReady={onReady} />
      )}
      <SafeAreaView style={s.overlay} edges={['top', 'bottom']}>
        <View style={s.top}>
          <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="닫기" style={s.round}>
            <Icon name="close" color="#fff" size={20} />
          </Pressable>
          <View style={s.topRight}>
            {usbDevices.length > 0 && (
              <Pressable onPress={() => setPreferPhone(!preferPhone)} hitSlop={12} accessibilityRole="button" style={s.pill}>
                <Text variant="label" color="#fff" style={{ fontWeight: '700' }}>{useUsb ? '폰 카메라로' : 'USB 카메라로'}</Text>
              </Pressable>
            )}
            {!useUsb && (
              <Pressable onPress={() => setTorch(!torch)} hitSlop={12} accessibilityRole="button"
                style={[s.pill, torch && { backgroundColor: palette.yellow }]}>
                <Text variant="label" color={torch ? palette.ink : '#fff'} style={{ fontWeight: '700' }}>{torch ? '조명 켜짐' : '조명 켜기'}</Text>
              </Pressable>
            )}
          </View>
        </View>
        <View style={{ alignItems: 'center', gap: space.md }}>
          <View style={s.frame} pointerEvents="none" />
          <View style={s.hint}>
            {useUsb && usbStatus !== 'streaming' ? (
              <Text variant="bodyStrong" color="#fff" style={{ textAlign: 'center' }}>{USB_STATUS_TEXT[usbStatus]}</Text>
            ) : (
              <>
                <Text variant="bodyStrong" color="#fff" style={{ textAlign: 'center' }}>렌즈를 두피에 살짝 대 주세요</Text>
                <Text variant="caption" color="rgba(255,255,255,0.75)" style={{ textAlign: 'center' }}>털이 또렷해지면 눌러요. 떨어지면 흐려져요</Text>
              </>
            )}
          </View>
        </View>
        <View style={s.bottom}>
          {pickError && (
            <Text variant="caption" color="#fff" style={{ textAlign: 'center', paddingHorizontal: space.lg }}>{pickError}</Text>
          )}
          {web && (
            <Text variant="micro" color="rgba(255,255,255,0.7)" style={{ textAlign: 'center' }}>
              웹에서는 화질이 낮아요. 앱(Expo Go)에서 찍으면 더 선명해요
            </Text>
          )}
          <View style={s.shutterRow}>
            <View style={s.side}>
              <Pressable onPress={pickFromLibrary} disabled={busy} hitSlop={12} accessibilityRole="button" accessibilityLabel="앨범에서 사진 올리기"
                style={s.album}>
                <Icon name="image" color="#fff" size={24} />
              </Pressable>
              <Text variant="micro" color="rgba(255,255,255,0.8)">앨범</Text>
            </View>
            <Pressable onPress={shoot} disabled={!canShoot || busy} accessibilityRole="button" accessibilityLabel="촬영"
              style={[s.shutter, (!canShoot || busy) && { opacity: 0.5 }]}>
              <View style={s.shutterInner} />
            </Pressable>
            <View style={s.side} />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'space-between' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: space.md },
  topRight: { flexDirection: 'row', gap: space.xs },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.15)' },
  frame: { width: '72%', aspectRatio: 1, borderRadius: 999, borderWidth: 3, borderColor: palette.violetSoft },
  hint: { backgroundColor: 'rgba(23,21,28,0.7)', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, gap: 2 },
  bottom: { alignItems: 'center', gap: space.md, paddingBottom: space.lg },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shutterRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', justifyContent: 'center' },
  side: { flex: 1, alignItems: 'center', gap: 4 },
  album: { width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff' },
});
