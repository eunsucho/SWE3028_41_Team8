// USB 현미경 촬영 화면 (촬영 화면에서 USB 카메라가 꽂혀 있을 때 대신 보인다).
// 현미경 사진은 640×480 같은 직사각형을 그대로 쓰므로, 원형 가이드 없이 카메라 비율 그대로 보여 준다.
// 선명하게 맞춘 채 멈추면 자동으로 찍고(autoCapture.ts), 셔터·현미경 Snap 버튼으로도 찍을 수 있다.
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/ui';
import { backend } from '@/data';
import { palette, space } from '@/theme/tokens';
import { AUTO_CAPTURE, autoCaptureState, FOCUS_TEXT, trimSamples, type AutoState, type FrameSample } from './autoCapture';
import { USB_STATUS_TEXT, UsbCameraView, type UsbCameraHandle, type UsbStatus } from './usbCamera';

/** 테스트 빌드(eas.json usb-test)에서만 선명도 숫자를 보여 준다. 자동 촬영 기준값을 실제 현미경에 맞추는 용도 */
const SHOW_NUMBERS = process.env.EXPO_PUBLIC_USB_DEBUG === '1';

type Props = {
  /** 찍은 사진 → 다음 단계(감은 시간·태그) */
  onCaptured: (uri: string) => void;
  onSwitchToPhone: () => void;
  onPickFromLibrary: () => void;
  /** 앨범 고르기 실패 등 위에서 내려오는 안내 */
  message?: string | null;
};

export function UsbCapture({ onCaptured, onSwitchToPhone, onPickFromLibrary, message }: Props) {
  const camera = useRef<UsbCameraHandle>(null);
  const samples = useRef<FrameSample[]>([]);
  const busyRef = useRef(false);
  const [status, setStatus] = useState<UsbStatus>('searching');
  const [aspect, setAspect] = useState(4 / 3);
  const [auto, setAuto] = useState<AutoState | null>(null);
  const [autoOn, setAutoOn] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [numbers, setNumbers] = useState<{ sharpness: number; peak: number; brightness: string } | null>(null);
  const streaming = status === 'streaming';

  const shoot = useCallback(async (how: 'auto' | 'shutter' | 'snap') => {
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
      samples.current = [];
      setAuto(null);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [onCaptured]);

  const onFrameStats = useCallback((sharpness: number, brightness: number) => {
    const now = Date.now();
    samples.current = trimSamples([...samples.current, { t: now, sharpness, brightness }], now);
    const state = autoCaptureState(samples.current);
    setAuto(state);
    if (SHOW_NUMBERS) {
      const peak = samples.current.reduce((m, x) => Math.max(m, x.sharpness), 0);
      setNumbers({ sharpness: Math.round(sharpness), peak: Math.round(peak), brightness: brightness.toFixed(2) });
    }
    if (autoOn && state.ready && !busyRef.current) shoot('auto');
  }, [autoOn, shoot]);

  const hint = !streaming
    ? USB_STATUS_TEXT[status]
    : error ?? message ?? (auto ? FOCUS_TEXT[auto.level] : FOCUS_TEXT.blurry);
  const sharp = streaming && auto?.level === 'sharp';

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <View style={s.top}>
          <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="닫기" style={s.round}>
            <Icon name="close" color="#fff" size={20} />
          </Pressable>
          <View style={s.topRight}>
            <Pressable onPress={() => setAutoOn(!autoOn)} hitSlop={12} accessibilityRole="switch" accessibilityState={{ checked: autoOn }}
              style={[s.pill, autoOn && { backgroundColor: palette.violet }]}>
              <Text variant="label" color="#fff" style={{ fontWeight: '700' }}>{autoOn ? '자동 촬영 켜짐' : '자동 촬영 꺼짐'}</Text>
            </Pressable>
            <Pressable onPress={onSwitchToPhone} hitSlop={12} accessibilityRole="button" style={s.pill}>
              <Text variant="label" color="#fff" style={{ fontWeight: '700' }}>폰 카메라로</Text>
            </Pressable>
          </View>
        </View>

        <View style={s.middle}>
          <View style={[s.preview, { aspectRatio: aspect }, sharp && s.previewSharp]}>
            <UsbCameraView ref={camera} style={StyleSheet.absoluteFill}
              onStatus={(st, info) => {
                setStatus(st);
                if (info.width > 0 && info.height > 0) setAspect(info.width / info.height);
                if (st !== 'streaming') { samples.current = []; setAuto(null); }
              }}
              onError={() => setStatus('closed')}
              onFrameStats={onFrameStats}
              onSnapButton={() => shoot('snap')} />
          </View>

          {streaming && (
            <View style={s.meterRow}>
              <Text variant="micro" color="rgba(255,255,255,0.7)">선명도</Text>
              <View style={s.meter}>
                <View style={[s.meterFill, { width: `${Math.round((auto?.meter ?? 0) * 100)}%` }, sharp && { backgroundColor: palette.violetSoft }]} />
                <View style={s.meterMark} />
              </View>
            </View>
          )}
          {streaming && numbers && (
            <Text variant="micro" color={palette.yellow} style={{ textAlign: 'center' }}>
              {`[테스트] 선명도 ${numbers.sharpness} · 이번 최고 ${numbers.peak} · 밝기 ${numbers.brightness} · 기준 ${AUTO_CAPTURE.SHARP_MIN}`}
            </Text>
          )}
          <View style={s.hint}>
            <Text variant="bodyStrong" color="#fff" style={{ textAlign: 'center' }}>{hint}</Text>
            {streaming && autoOn && sharp && !busy && (
              <Text variant="caption" color="rgba(255,255,255,0.75)" style={{ textAlign: 'center' }}>
                {auto && auto.progress < 1 ? '멈춰 있으면 자동으로 찍어요' : '찍는 중…'}
              </Text>
            )}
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
  topRight: { flexDirection: 'row', gap: space.xs },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.15)' },
  middle: { flex: 1, justifyContent: 'center', gap: space.md },
  preview: { width: '100%', backgroundColor: '#111', borderWidth: 3, borderColor: 'transparent', overflow: 'hidden' },
  previewSharp: { borderColor: palette.violetSoft },
  meterRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg },
  meter: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  meterFill: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
  meterMark: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: 2, backgroundColor: palette.yellow },
  hint: { alignSelf: 'center', backgroundColor: 'rgba(23,21,28,0.7)', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, gap: 2, marginHorizontal: space.lg },
  shutterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingBottom: space.lg },
  side: { flex: 1, alignItems: 'center', gap: 4 },
  album: { width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff' },
});
