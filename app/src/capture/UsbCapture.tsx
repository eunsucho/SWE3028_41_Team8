// USB 현미경 촬영 화면 (촬영은 이 화면 하나. 폰 카메라 촬영은 11/22에 뺐다).
// 현미경 사진(640×480 등 직사각형)을 그대로 분석에 쓰므로 원형 가이드 없이 카메라 비율 그대로 보여 준다.
// 초점·밝기를 화면에서 계산하지 않는다 (2026-11-29). 사용자가 보고 셔터나 현미경 Snap 버튼으로 찍고, 두피가 안 보이면 분석 뒤
// 두피 판정 헤드가 다시 찍기를 권한다 (analysis/scalp.ts). 자동 촬영은 없다.
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/ui';
import { backend } from '@/data';
import { palette, space } from '@/theme/tokens';
import { USB_STATUS_TEXT, UsbCameraView, type UsbCameraHandle, type UsbStatus } from './usbCamera';

type Props = {
  /** USB 현미경이 꽂혀 있나 (useUsbDevices) */
  connected: boolean;
  /** 찍은 사진 → 다음 단계(감은 시간·태그) */
  onCaptured: (uri: string) => void;
  onPickFromLibrary: () => void;
  /** 앨범 고르기 실패 등 위에서 내려오는 안내 */
  message?: string | null;
  /** 지금 찍는 자리 (capture/spots.ts). total = 이번에 찍을 자리 수(간편 1 · 정밀 5), art = 자리 머리 그림 */
  spot?: { name: string; hint: string; index: number; total: number; art?: ImageSourcePropType };
};

export function UsbCapture({ connected, onCaptured, onPickFromLibrary, message, spot }: Props) {
  const camera = useRef<UsbCameraHandle>(null);
  const busyRef = useRef(false);
  const [status, setStatus] = useState<UsbStatus>('searching');
  const [aspect, setAspect] = useState(4 / 3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const streaming = connected && status === 'streaming';

  const shoot = useCallback(async (how: 'shutter' | 'snap') => {
    if (busyRef.current || !camera.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const photo = await camera.current.takePicture();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      backend.track('photo_taken', { source: 'usb', how });
      onCaptured(photo.uri);
    } catch {
      setError('사진을 찍지 못했어요. 다시 눌러 주세요');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [onCaptured]);

  const hint = !connected
    ? '현미경을 폰에 연결해 주세요'
    : !streaming
      ? USB_STATUS_TEXT[status]
      : error ?? message ?? '렌즈를 두피에 붙이고 배율을 돌려 화면이 선명해지면 촬영 버튼을 눌러 주세요.';

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <View style={s.top}>
          <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="닫기" style={s.round}>
            <Icon name="close" color="#fff" size={20} />
          </Pressable>
          {spot && (
            <View style={s.spot}>
              {spot.art && <Image source={spot.art} style={s.spotArt} accessibilityIgnoresInvertColors />}
              <Text variant="bodyStrong" color="#fff" style={{ fontWeight: '700' }}>{spot.name}</Text>
              <Text variant="caption" color="rgba(255,255,255,0.7)">{spot.hint}</Text>
              {spot.total > 1 && <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
                {Array.from({ length: spot.total }, (_, i) => (
                  <View key={i} style={[s.spotDot, i < spot.index && { backgroundColor: palette.violetSoft }, i === spot.index && { backgroundColor: '#fff', width: 16 }]} />
                ))}
              </View>}
            </View>
          )}
          <View style={{ width: 40 }} />
        </View>

        <View style={s.middle}>
          <View style={[s.preview, { aspectRatio: aspect }]}>
            {connected ? (
              <UsbCameraView ref={camera} style={StyleSheet.absoluteFill}
                onStatus={(st, info) => {
                  setStatus(st);
                  if (info.width > 0 && info.height > 0) setAspect(info.width / info.height);
                }}
                onError={() => setStatus('closed')}
                onSnapButton={() => shoot('snap')} />
            ) : (
              <View style={s.empty}>
                <Icon name="camera" color="rgba(255,255,255,0.5)" size={40} />
                <Text variant="caption" color="rgba(255,255,255,0.6)" style={{ textAlign: 'center' }}>
                  {'현미경을 폰에 연결하면 화면이 나와요'}
                </Text>
              </View>
            )}
          </View>

          <View style={s.hint}>
            <Text variant="bodyStrong" color="#fff" style={{ textAlign: 'center' }}>{hint}</Text>
          </View>
        </View>

        <View style={s.shutterRow}>
          <View style={s.side}>
            <Pressable onPress={onPickFromLibrary} disabled={busy} hitSlop={12} accessibilityRole="button" accessibilityLabel="앨범에서 사진 올리기" style={s.album}>
              <Icon name="image" color="#fff" size={24} />
            </Pressable>
            <Text variant="micro" color="rgba(255,255,255,0.8)">앨범</Text>
          </View>
          <Pressable onPress={() => shoot('shutter')} disabled={!streaming || busy} accessibilityRole="button" accessibilityLabel="촬영"
            style={[s.shutter, (!streaming || busy) && { opacity: 0.5 }]}>
            <View style={s.shutterInner} />
          </Pressable>
          <View style={s.side} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: space.md },
  spot: { alignItems: 'center', gap: 1 },
  spotArt: { width: 48, height: 48, borderRadius: 12, marginBottom: 4 },
  spotDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.3)' },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  middle: { flex: 1, justifyContent: 'center', gap: space.md },
  preview: { width: '100%', backgroundColor: '#111', borderWidth: 3, borderColor: 'transparent', overflow: 'hidden' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  hint: { alignSelf: 'center', backgroundColor: 'rgba(23,21,28,0.75)', borderRadius: 16, paddingHorizontal: 18, paddingVertical: 12, marginHorizontal: space.lg },
  shutterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingBottom: space.lg },
  side: { flex: 1, alignItems: 'center', gap: 4 },
  album: { width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff' },
});
