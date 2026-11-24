import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';

import { Icon } from '@/components/Icon';
import { SpotCharacter } from '@/components/SpotCharacter';
import { Button, Text } from '@/components/ui';
import { placesWord, SPOTS, spotShots } from '@/capture/spots';
import { color, palette, radius, space } from '@/theme/tokens';

/**
 * 여러 자리 촬영: 한 자리를 찍을 때마다 나오는 화면 (브랜치 feature/multi-spot).
 * 위에는 자리 순서(반원), 아래에는 머리카락이 한 가닥씩 채워지는 캐릭터. 다 찍으면 감은 시간 단계로.
 */
export default function SpotDone() {
  const params = useLocalSearchParams<{ done: string; experimentId?: string; baseline?: string }>();
  const done = Math.max(1, Math.min(SPOTS.length, Number(params.done) || 1));
  const { width } = useWindowDimensions();
  const finished = done >= SPOTS.length;
  const next = SPOTS[done];
  const keep = { experimentId: params.experimentId, baseline: params.baseline };

  const shoot = (spot: number) => router.replace({ pathname: '/capture/camera', params: { ...keep, spot: String(spot) } });
  // 분석·저장은 아직 첫 자리 사진 한 장만 (spots.ts)
  const finish = () => router.replace({ pathname: '/capture/tags', params: { ...keep, uri: spotShots.list()[0] } });
  const quit = () => {
    spotShots.reset();
    router.replace('/');
  };

  const [boxH, setBoxH] = useState(0);
  // 캐릭터를 크게, 머리카락이 반원 안에 들어오게. 몸통 아래는 화면 끝까지 이어 붙인다 (그림 맨 아래 몸통 폭 = 22~377/400)
  const size = Math.min(width * 0.96, 400);
  const arc = arcGeometry(width);
  const charTop = arc.cy - size * 0.3;
  return (
    <SafeAreaView style={st.screen} edges={['top', 'bottom']}>
      <View style={st.top}>
        <Pressable onPress={quit} hitSlop={12} accessibilityRole="button" accessibilityLabel="촬영 그만하기"><Icon name="close" /></Pressable>
      </View>
      <View style={{ alignItems: 'center', gap: 4, paddingHorizontal: space.lg }}>
        <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }}>{`${SPOTS[done - 1].name} 완료`}</Text>
        <Text variant="title1" style={{ textAlign: 'center' }}>{finished ? '다섯 곳 모두 찍었어요' : `다음은 ${next.name}`}</Text>
      </View>

      <View style={{ flex: 1, overflow: 'hidden' }} onLayout={(e) => setBoxH(e.nativeEvent.layout.height)}>
        <SpotArc width={width} done={done} />
        <View style={{ position: 'absolute', top: charTop, left: (width - size) / 2 }}>
          <SpotCharacter filled={done} total={SPOTS.length} size={size} />
        </View>
        {boxH > charTop + size && (
          <View style={{ position: 'absolute', top: charTop + size - 1, height: boxH - charTop - size + 1,
            left: (width - size) / 2 + size * 0.055, width: size * 0.89, backgroundColor: BODY_COLOR }} />
        )}
        <View style={st.cards}>
          {finished ? (
            <View style={[st.card, { flex: 1 }]}>
              <Text variant="caption" color={color.text.secondary}>다음 단계</Text>
              <Text variant="bodyStrong">감은 시간 선택, 분석</Text>
            </View>
          ) : (
            <>
              <View style={[st.card, { flex: 1.4 }]}>
                <Text variant="caption" color={color.text.secondary}>다음 자리</Text>
                <Text variant="bodyStrong">{next.hint}</Text>
              </View>
              <View style={[st.card, { flex: 1 }]}>
                <Text variant="caption" color={color.text.secondary}>남은 자리</Text>
                <Text variant="bodyStrong">{placesWord(SPOTS.length - done)}</Text>
              </View>
            </>
          )}
        </View>
      </View>

      <View style={st.footer}>
        <Button variant="secondary" label="다시 찍기" onPress={() => shoot(done - 1)} style={{ flex: 1 }} />
        <Button label={finished ? '분석하기' : `${next.name} 찍기`} icon={finished ? undefined : 'camera'}
          onPress={finished ? finish : () => shoot(done)} style={{ flex: 1.6 }} />
      </View>
      {!finished && (
        <Pressable onPress={finish} hitSlop={8} accessibilityRole="button" style={{ alignSelf: 'center', paddingBottom: space.sm }}>
          <Text variant="caption" color={color.text.secondary}>여기까지 찍은 사진으로 분석하기</Text>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

/** 자리 순서 반원: 찍은 자리는 보라, 다음 자리는 테두리, 남은 자리는 연보라 */
function arcGeometry(width: number) {
  const r = Math.min(width * 0.38, 160);
  return { r, cx: width / 2, cy: r + 34 + ARC_TOP };
}
const ARC_TOP = space.md;
// 캐릭터 그림(body.png) 몸통 색. 토큰 ink(#17151C)와 살짝 달라 이어 붙인 부분이 보이지 않게 그림 값을 쓴다
const BODY_COLOR = '#121016';

function SpotArc({ width, done }: { width: number; done: number }) {
  const { r, cx, cy } = arcGeometry(width);
  const pt = (i: number) => {
    const a = Math.PI - (Math.PI * i) / (SPOTS.length - 1);
    return { x: cx + r * Math.cos(a), y: cy - r * Math.sin(a) };
  };
  const arc = (to: number) => {
    const e = pt(to);
    return `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${e.x} ${e.y}`;
  };
  return (
    <Svg width={width} height={cy + 12} style={{ position: 'absolute', top: 0 }}>
      <Path d={arc(SPOTS.length - 1)} stroke={palette.lavenderStrong} strokeWidth={10} strokeLinecap="round" fill="none" />
      {done > 1 && <Path d={arc(Math.min(done, SPOTS.length) - 1)} stroke={palette.violet} strokeWidth={10} strokeLinecap="round" fill="none" />}
      {SPOTS.map((s, i) => {
        const p = pt(i);
        const isNext = i === done;
        return (
          <G key={s.key}>
            <Circle cx={p.x} cy={p.y} r={isNext ? 10 : 7} fill={i < done ? palette.violet : isNext ? '#FFFFFF' : palette.lavenderStrong}
              stroke={isNext ? palette.violet : 'none'} strokeWidth={3} />
            <SvgText x={p.x} y={p.y - 16} fontSize={12} fontWeight={i <= done ? '700' : '500'} textAnchor="middle"
              fill={i <= done ? palette.ink : color.text.tertiary}>{s.name}</SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.lavender },
  top: { padding: space.md },
  cards: { position: 'absolute', left: space.lg, right: space.lg, bottom: space.md, flexDirection: 'row', gap: space.xs },
  card: { backgroundColor: '#FFFFFF', borderRadius: radius.md, padding: space.md, gap: 2 },
  footer: { flexDirection: 'row', gap: space.xs, paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.sm },
});
