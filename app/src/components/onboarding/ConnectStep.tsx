import { useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Image, Linking, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { useUsbDevices } from '@/capture/usbCamera';
import { Doppel } from '@/components/Doppel';
import { Button, Text } from '@/components/ui';
import { palette, soft, space } from '@/theme/tokens';
import { Gradient, GUTTER, Room, Stage, TextButton, Title, TopBar } from './kit';

const W = 312;
const H = 384;

/** 폰과 현미경이 선으로 이어진 그림. 꽂히면 폰 속 두플갱어가 눈을 크게 뜬다 */
function ConnectScene({ on }: { on: boolean }) {
  const [wait] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (on) return;
    const loop = Animated.loop(Animated.timing(wait, { toValue: 1, duration: 1500, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [on, wait]);
  return (
    <View style={s.scene}>
      <Gradient colors={['#E3DCFD', '#D6CCFB']} />
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        {on && [-64, -38, -12].map((a) => {
          const [x, y] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
          return <Path key={a} d={`M${162 + x * 10} ${54 + y * 14} L${162 + x * 24} ${54 + y * 28}`} stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />;
        })}
        <Path d="M106 298 C106 380 202 376 238 314 C298 212 298 18 254 14 C234 12 226 22 226 40" stroke={palette.ink} strokeWidth={5} strokeLinecap="round" fill="none" />
        <Rect x={98} y={284} width={16} height={14} rx={3} fill="#A9A3BD" />
        <Rect x={93} y={294} width={26} height={24} rx={6} fill={palette.ink} />
        <Rect x={42} y={34} width={128} height={252} rx={26} fill={palette.ink} />
        <Rect x={49} y={41} width={114} height={238} rx={20} fill="#EFEAFF" />
        <Rect x={89} y={49} width={34} height={7} rx={3.5} fill={palette.ink} />
      </Svg>
      <View style={{ position: 'absolute', left: 106 - 41, top: 134 }}><Doppel width={82} blank expr={on ? 'joy' : 'up'} hop={on ? 1 : 0} shadow={0.2} /></View>
      {!on && (
        <View style={{ position: 'absolute', left: 91, top: 212, flexDirection: 'row', gap: 6 }}>
          {[0, 1, 2].map((i) => (
            <Animated.View key={i} style={[s.dot, { opacity: wait.interpolate({ inputRange: [0, 0.2 + i * 0.2, 0.4 + i * 0.2, 1], outputRange: [0.25, 0.25, 1, 0.25] }) }]} />
          ))}
        </View>
      )}
      <Image source={require('../../../assets/onboarding/scope.png')} style={{ position: 'absolute', left: 226 - 24, top: 34, width: 48, height: 206 }} resizeMode="contain" accessibilityIgnoresInvertColors />
    </View>
  );
}

/**
 * 현미경 꽂기 + 카메라 권한 (Figma 26번 6 · 6-1 · 6-2). 안드로이드는 USB 현미경도 카메라 권한이 있어야 열린다.
 * 온보딩(onboarding/connect)과, 권한 없이 촬영 화면에 들어왔을 때(capture/camera) 같이 쓴다.
 */
export function ConnectStep({ step, cta, onReady, onPhoto, onBack }: {
  step?: number; cta: string; onReady: () => void; onPhoto: () => void; onBack: () => void;
}) {
  const connected = useUsbDevices().length > 0;
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [help, setHelp] = useState(false);
  // 설정에서 카메라를 켜고 돌아오면 바로 알아본다
  useEffect(() => {
    const sub = AppState.addEventListener('change', (v) => { if (v === 'active') getPermission().catch(() => {}); });
    return () => sub.remove();
  }, [getPermission]);
  const was = useRef(connected);
  useEffect(() => {
    if (connected && !was.current) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    was.current = connected;
  }, [connected]);

  if (permission && !permission.granted && !permission.canAskAgain) {
    return (
      <Stage top={<TopBar step={step} onBack={onBack} />} footer={
        <>
          <Button label="설정 열기" onPress={() => Linking.openSettings()} />
          <TextButton label="찍어 둔 사진 올리기" onPress={onPhoto} />
        </>
      }>
        <Title sub={'설정에서 카메라를 허용하면\n현미경 화면이 보여요.'}>카메라 권한이 꺼져 있어요</Title>
        <Room height={380} style={{ marginHorizontal: GUTTER }} floor={70} char={<Doppel width={210} blank expr="worry" shadow={0.36} />}>
          <View style={s.setting}>
            <Text variant="headline">카메라</Text>
            <View style={s.switch}><View style={s.knob} /></View>
          </View>
        </Room>
      </Stage>
    );
  }

  const granted = Boolean(permission?.granted);
  async function go() {
    if (granted) return onReady();
    if ((await requestPermission()).granted) onReady();
  }

  return (
    <Stage top={<TopBar step={step} onBack={onBack} />} footer={
      <>
        {connected
          ? <Button label={granted ? cta : '카메라 허용하기'} onPress={go} />
          : <Button label="연결을 기다리는 중" disabled />}
        {!connected && <TextButton label={help ? '찍어 둔 사진 올리기' : '연결이 안 돼요'} onPress={() => (help ? onPhoto() : setHelp(true))} />}
      </>
    }>
      <Title>{connected ? '현미경이 연결됐어요' : '현미경을 폰에 꽂아 주세요'}</Title>
      <ConnectScene on={connected} />
      <Text color={soft.sub} style={s.note}>
        {connected
          ? granted ? '이제 두피를 찍을 수 있어요.' : '화면에 두피가 보이도록\n카메라 권한을 한 번 허용해 주세요.'
          : help ? '케이블을 뺐다가 끝까지 다시 꽂아 주세요.\n폰 설정에 OTG 항목이 있으면 켜 주세요.' : '충전 단자에 꽂으면 자동으로 알아봐요.\n안 맞으면 C타입 젠더를 끼워 주세요.'}
      </Text>
    </Stage>
  );
}

const s = StyleSheet.create({
  scene: { width: W, height: H, alignSelf: 'center', borderRadius: 34, overflow: 'hidden' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: soft.violet },
  note: { textAlign: 'center', marginTop: space.lg, lineHeight: 23 },
  setting: { margin: 28, paddingHorizontal: 24, height: 72, borderRadius: 26, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', boxShadow: soft.shadow },
  switch: { width: 52, height: 32, borderRadius: 16, backgroundColor: '#D3D0DC', padding: 3 },
  knob: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF' },
});
