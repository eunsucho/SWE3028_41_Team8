import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { checkScalpOnDevice } from '@/analysis';
import { markKeptAnyway } from '@/capture/scalpCheck';
import { isCaptureMode, spotShots } from '@/capture/spots';
import { usbCameraSupported } from '@/capture/usbCamera';
import { Doppel } from '@/components/Doppel';
import { PhotoFrame, Stage, TextButton, Title, TopBar, useStageWidth } from '@/components/onboarding/kit';
import { Button } from '@/components/ui';
import { backend } from '@/data';
import { useFirstCapture } from '@/state/firstCapture';

/**
 * 촬영 직후 두피 판정 (감은 시간·습관을 묻기 전). 두피 판정 헤드가 두피가 아니라고 하면 다시 찍기를 권하고,
 * 그래도 이 사진을 쓰고 싶으면 "이 사진으로 선택"으로 넘어간다 (본 분석에서도 다시 막지 않는다).
 * 판정을 못 하는 경우(모델 오류 등)는 막지 않고 그냥 넘어간다 — 분석 단계에서 다시 알려 준다.
 */
export default function Check() {
  const { uri, mode: modeParam, spot: spotParam } = useLocalSearchParams<{ uri: string; mode?: string; spot?: string }>();
  const mode = isCaptureMode(modeParam) ? modeParam : 'quick';
  const spot = Number(spotParam) || 0;
  const [notScalp, setNotScalp] = useState(false);
  const started = useRef(false);
  const first = useFirstCapture();
  const width = useStageWidth();

  /** 통과·"이 사진으로 선택" 뒤: 한 장 촬영이면 감은 시간·습관, 여러 자리면 다음 자리로 */
  const onward = (kept: boolean) => {
    if (!uri) return;
    if (kept) markKeptAnyway(uri);
    if (mode !== 'full') return router.replace({ pathname: '/capture/tags', params: { uri, spot: String(spot) } });
    spotShots.set(spot, uri);
    router.replace({ pathname: '/capture/spot', params: { done: String(spot + 1) } });
  };

  useEffect(() => {
    if (!uri || started.current) return;
    started.current = true;
    checkScalpOnDevice(uri).then(
      (r) => {
        backend.track('scalp_precheck', { scalp: r.scalp, prob: r.prob == null ? null : Math.round(r.prob * 1000) / 1000 });
        if (r.scalp) onward(false);
        else setNotScalp(true);
      },
      (e) => { // 판정을 못 해도 막지 않는다. 통과와 구분되게 남긴다
        backend.track('scalp_precheck_error', { message: String(e).slice(0, 120) });
        onward(false);
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uri]);

  const reshoot = () => router.replace({ pathname: '/capture/camera', params: { spot: String(spot), mode } });

  // Figma 26번 8-1. 확인하는 동안에도 같은 자리에 내 사진을 보여 준다
  return (
    <Stage top={<TopBar step={first ? 1 : undefined} onBack={reshoot} />} footer={notScalp ? (
      <>
        <Button label={usbCameraSupported ? '다시 찍기' : '다른 사진 고르기'} onPress={reshoot} />
        <TextButton label="이 사진으로 보기" onPress={() => onward(true)} />
      </>
    ) : undefined}>
      {notScalp
        ? <Title sub={'렌즈를 두피에 붙이고\n배율을 돌려 선명하게 맞춰 주세요.'}>두피가 잘 안 보여요</Title>
        : <Title sub="두피가 잘 보이는지 보고 있어요.">사진을 확인하는 중</Title>}
      <View style={{ alignItems: 'center', paddingTop: 12 }}>
        <PhotoFrame uri={uri} width={Math.min(width - 80, 300)} frame={10} tilt={notScalp ? -3 : 0} />
      </View>
      <View style={{ flex: 1, minHeight: 150, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 12 }}>
        <Doppel width={170} blank expr={notScalp ? 'worry' : 'up'} shadow={0.3} />
      </View>
    </Stage>
  );
}
