// USB 현미경 촬영 화면 (촬영은 이 화면 하나. 폰 카메라 촬영은 11/22에 뺐다).
// Figma 26번 8: 연보라 바탕, 위에 실시간 화면, 아래에 올려다보는 두플갱어와 셔터.
// 현미경 사진(640×480 등 직사각형)을 그대로 분석에 쓰므로 원형 가이드 없이 카메라 비율 그대로 보여 준다.
// 초점·밝기를 화면에서 계산하지 않는다 (2026-11-29). 사용자가 보고 셔터나 현미경 Snap 버튼으로 찍고, 두피가 안 보이면 분석 뒤
// 두피 판정 헤드가 다시 찍기를 권한다 (analysis/scalp.ts). 자동 촬영은 없다.
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';

import { Doppel } from '@/components/Doppel';
import { Icon } from '@/components/Icon';
import { Gradient, Stage, TopBar, useStageWidth } from '@/components/onboarding/kit';
import { Text } from '@/components/ui';
import { backend } from '@/data';
import { color, soft, space } from '@/theme/tokens';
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
  const width = useStageWidth();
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

  const problem = error ?? message;
  const title = !connected ? '현미경을 폰에 꽂아 주세요' : !streaming ? USB_STATUS_TEXT[status] : '선명하게 보일 때 눌러 주세요';
  const sub = !connected ? '꽂으면 이 자리에 두피가 보여요.' : spot?.total && spot.total > 1 ? spot.hint : '현미경에 달린 버튼으로도 찍을 수 있어요.';

  return (
    <Stage scroll={false}
      background={<><Gradient colors={soft.stage} /><View style={s.floor} /></>}
      top={<TopBar title={spot?.name ?? '정수리'} onBack={() => router.back()} />}
      footer={
        <View style={s.shutterRow}>
          <Pressable onPress={onPickFromLibrary} disabled={busy} hitSlop={12} accessibilityRole="button" accessibilityLabel="찍어 둔 사진 올리기" style={s.album}>
            <Icon name="image" size={24} />
          </Pressable>
          <Pressable onPress={() => shoot('shutter')} disabled={!streaming || busy} accessibilityRole="button" accessibilityLabel="촬영"
            style={({ pressed }) => [s.shutter, { opacity: !streaming || busy ? 0.5 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
            <View style={s.shutterInner} />
          </Pressable>
          <View style={{ width: 48 }} />
        </View>
      }>
      {spot && spot.total > 1 && (
        <View style={s.dots} accessibilityLabel={`${spot.total}곳 중 ${spot.index + 1}번째`}>
          {Array.from({ length: spot.total }, (_, i) => <View key={i} style={[s.dot, i <= spot.index && { backgroundColor: soft.violet }, i === spot.index && { width: 18 }]} />)}
        </View>
      )}
      <View style={s.frame}>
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
            <Image source={require('../../assets/onboarding/scope.png')} style={{ width: 40, height: 150, opacity: 0.9 }} resizeMode="contain" accessibilityIgnoresInvertColors />
          )}
          {streaming && <View style={s.live}><View style={s.liveDot} /><Text variant="caption" color="#FFFFFF" style={{ fontWeight: '600' }}>실시간</Text></View>}
        </View>
      </View>
      <View style={s.words}>
        <Text style={s.title}>{title}</Text>
        {problem
          ? <Text variant="label" color={color.text.danger} style={{ textAlign: 'center' }}>{problem}</Text>
          : <Text variant="label" style={{ textAlign: 'center', opacity: 0.72 }}>{sub}</Text>}
      </View>
      <View style={s.char}><Doppel width={Math.min(width * 0.54, 206)} blank expr={busy ? 'wink' : connected ? 'up' : 'hello'} shadow={0.36} /></View>
    </Stage>
  );
}

const s = StyleSheet.create({
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '24%', backgroundColor: soft.stageFloor },
  dots: { flexDirection: 'row', gap: 5, justifyContent: 'center', paddingBottom: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
  frame: { marginHorizontal: 10, padding: 6, borderRadius: 20, backgroundColor: '#FFFFFF', boxShadow: soft.deepShadow },
  preview: { width: '100%', borderRadius: 14, overflow: 'hidden', backgroundColor: '#EDE8FD', alignItems: 'center', justifyContent: 'center' },
  live: { position: 'absolute', left: 12, top: 12, flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: 'rgba(23,21,28,0.62)' },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#FF6B7F' },
  words: { alignItems: 'center', gap: 4, paddingTop: space.lg, paddingHorizontal: space.xl },
  title: { fontSize: 19, lineHeight: 27, fontWeight: '700', letterSpacing: -0.6, textAlign: 'center' },
  char: { flex: 1, minHeight: 90, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden', paddingBottom: space.lg },
  shutterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: space.sm },
  album: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center' },
  shutter: { width: 84, height: 84, borderRadius: 42, borderWidth: 4, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#FFFFFF' },
});
