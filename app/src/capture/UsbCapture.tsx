// USB 현미경 촬영 화면 (촬영은 이 화면 하나. 폰 카메라 촬영은 11/22에 뺐다).
// 현미경 사진(640×480 등 직사각형)을 그대로 분석에 쓰므로 원형 가이드 없이 카메라 비율 그대로 보여 준다.
// 초점 안내(focus.ts)를 보고 사용자가 셔터나 현미경 Snap 버튼으로 찍는다. 자동 촬영은 없다.
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/ui';
import { backend } from '@/data';
import { palette, space } from '@/theme/tokens';
import { FOCUS_TEXT, newFocusTracker, pushSample, type FocusState } from './focus';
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
  const tracker = useRef(newFocusTracker());
  const busyRef = useRef(false);
  const [status, setStatus] = useState<UsbStatus>('searching');
  const [aspect, setAspect] = useState(4 / 3);
  const [focus, setFocus] = useState<FocusState | null>(null);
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
      backend.track('photo_taken', { source: 'usb', how, focus: tracker.current.level });
      onCaptured(photo.uri);
    } catch {
      setError('사진을 찍지 못했어요. 다시 눌러 주세요');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [onCaptured]);

  const onFrameStats = useCallback((sharpness: number, brightness: number) => {
    setFocus(pushSample(tracker.current, { t: Date.now(), sharpness, brightness }));
  }, []);

  const hint = !connected
    ? '현미경을 폰에 연결해 주세요'
    : !streaming
      ? USB_STATUS_TEXT[status]
      : error ?? message ?? FOCUS_TEXT[focus?.level ?? 'blurry'];
  const sharp = streaming && focus?.level === 'sharp';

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
          <View style={[s.preview, { aspectRatio: aspect }, sharp && s.previewSharp]}>
            {connected ? (
              <UsbCameraView ref={camera} style={StyleSheet.absoluteFill}
                onStatus={(st, info) => {
                  setStatus(st);
                  if (info.width > 0 && info.height > 0) setAspect(info.width / info.height);
                  if (st !== 'streaming') { tracker.current = newFocusTracker(); setFocus(null); }
                }}
                onError={() => setStatus('closed')}
                onFrameStats={onFrameStats}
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

          {streaming && (
            <View style={s.meterRow}>
              <Text variant="label" color={sharp ? palette.violetPale : 'rgba(255,255,255,0.75)'} style={{ fontWeight: '700', width: 52 }}>
                {sharp ? '선명' : '초점'}
              </Text>
              <View style={s.meter}>
                <View style={[s.meterFill, { width: `${Math.round((focus?.meter ?? 0) * 100)}%` }, sharp && { backgroundColor: palette.violetSoft }]} />
              </View>
            </View>
          )}
          <View style={[s.hint, sharp && { backgroundColor: palette.violet }]}>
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
            style={[s.shutter, sharp && { borderColor: palette.violetSoft }, (!streaming || busy) && { opacity: 0.5 }]}>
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
  previewSharp: { borderColor: palette.violetSoft },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  meterRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg },
  meter: { flex: 1, height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  meterFill: { height: 10, borderRadius: 5, backgroundColor: '#fff' },
  hint: { alignSelf: 'center', backgroundColor: 'rgba(23,21,28,0.75)', borderRadius: 16, paddingHorizontal: 18, paddingVertical: 12, marginHorizontal: space.lg },
  shutterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingBottom: space.lg },
  side: { flex: 1, alignItems: 'center', gap: 4 },
  album: { width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff' },
});
