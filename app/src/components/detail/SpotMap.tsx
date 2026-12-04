import { Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import { SPOT_ART } from '@/capture/spotArt';
import type { SpotKey } from '@/capture/spots';
import { COLOR_OF } from '@/components/doppel/shapes';
import { Text } from '@/components/ui';
import { SPOT_NAME, type spotSummary } from '@/domain/spots';
import { palette } from '@/theme/tokens';

// 위에서 본 머리(정수리 그림, 코가 위) 안 자리와 이름표 자리 (그림판 342×286)
const W = 342;
export const MAP_RATIO = 286 / W;
const ART = { size: 330, x: 6, y: -20 };
const AT: Record<SpotKey, { x: number; y: number; tag: { x: number; y: number; side: 'left' | 'right' } }> = {
  front: { x: 171, y: 66, tag: { x: 12, y: 26, side: 'left' } },
  crown: { x: 171, y: 156, tag: { x: 330, y: 26, side: 'right' } },
  left: { x: 116, y: 150, tag: { x: 12, y: 128, side: 'left' } },
  right: { x: 226, y: 150, tag: { x: 330, y: 128, side: 'right' } },
  back: { x: 171, y: 232, tag: { x: 330, y: 226, side: 'right' } },
};
const TAG = { w: 74, h: 44 };

/**
 * 다섯 곳이 어떤지 한눈에: 위에서 본 머리에 자리마다 점 (색 = 가장 눈에 띄는 증상, 클수록 심함, 양호면 작은 흰 점).
 * 이름표나 점을 누르면 그 자리로.
 */
export function SpotMap({ spots, width, onPick }: { spots: ReturnType<typeof spotSummary>; width: number; onPick: (k: SpotKey) => void }) {
  const k = width / W;
  const dot = (degree: number) => 8 + degree * 5;
  return (
    <View style={{ width, height: width * MAP_RATIO, borderRadius: 22, overflow: 'hidden', backgroundColor: '#E6E0FD' }}>
      <Image source={SPOT_ART.crown} style={{ position: 'absolute', left: ART.x * k, top: ART.y * k, width: ART.size * k, height: ART.size * k }} accessibilityIgnoresInvertColors />
      <Svg width={width} height={width * MAP_RATIO} viewBox={`0 0 ${W} ${W * MAP_RATIO}`} style={StyleSheet.absoluteFill}>
        {spots.map(({ key }) => {
          const p = AT[key];
          const x = p.tag.x + (p.tag.side === 'left' ? TAG.w - 14 : 14 - TAG.w);
          return <Line key={key} x1={x} y1={p.tag.y + TAG.h / 2} x2={p.x} y2={p.y} stroke="#FFFFFF" strokeWidth={1.4} />;
        })}
        {spots.map(({ key, symptom, degree }) => (
          <Circle key={key} cx={AT[key].x} cy={AT[key].y} r={symptom ? dot(degree) : 7} fill={symptom ? COLOR_OF[symptom.key] : '#FFFFFF'} stroke="#FFFFFF" strokeWidth={2.4} />
        ))}
      </Svg>
      {spots.map(({ key, symptom, score }) => {
        const p = AT[key];
        return (
          <Pressable key={key} onPress={() => onPick(key)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${SPOT_NAME[key]}, ${symptom ? `${symptom.label} ${score}점` : '양호'}. 자세히 보기`}
            style={[s.tag, { top: p.tag.y * k, left: (p.tag.side === 'left' ? p.tag.x : p.tag.x - TAG.w) * k, width: TAG.w * k }]}>
            <Text variant="label" style={{ fontWeight: '700' }}>{SPOT_NAME[key]}</Text>
            <Text variant="caption" color={palette.ink} style={{ fontWeight: '500' }} numberOfLines={1}>{symptom ? `${symptom.label} ${score}` : '양호'}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  tag: { position: 'absolute', minHeight: TAG.h, paddingVertical: 3, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
});
