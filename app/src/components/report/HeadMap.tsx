import { Pressable, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Text as SvgText } from 'react-native-svg';

import { SPOTS, type SpotKey } from '@/capture/spots';
import { color, palette } from '@/theme/tokens';

// 위에서 본 머리 (이마가 위). 자리 점 위치는 200×190 기준
const POS: Record<SpotKey, { x: number; y: number }> = {
  front: { x: 100, y: 38 },
  crown: { x: 100, y: 92 },
  left: { x: 42, y: 104 },
  right: { x: 158, y: 104 },
  back: { x: 100, y: 152 },
};
const W = 200;
const H = 190;

/**
 * 결과 화면 자리별 지도 (시안 C1). 찍은 자리는 그 자리에서 가장 눈에 띈 증상 색, 안 찍은 자리는 점선.
 * 점을 누르면 그 자리 사진을 아래에 보여 준다.
 */
export function HeadMap({ colors, selected, onSelect, size = 220 }: {
  /** 자리 → 점 색. 없으면 안 찍은 자리 */
  colors: Partial<Record<SpotKey, string>>;
  selected: SpotKey | null;
  onSelect: (k: SpotKey) => void;
  size?: number;
}) {
  const scale = size / W;
  return (
    <View style={{ width: size, height: H * scale, alignSelf: 'center' }}>
      <Svg width={size} height={H * scale} viewBox={`0 0 ${W} ${H}`}>
        <Ellipse cx={100} cy={100} rx={78} ry={86} fill={color.bg.subtle} stroke={color.border.default} strokeWidth={1.5} />
        <Path d="M84 16 q16 -9 32 0" stroke={color.border.default} strokeWidth={1.5} fill="none" />
        <SvgText x={100} y={10} fontSize={10} textAnchor="middle" fill={color.text.tertiary}>이마</SvgText>
        {SPOTS.map((s) => {
          const p = POS[s.key];
          const c = colors[s.key];
          const on = selected === s.key;
          return (
            <G key={s.key}>
              {on && <Circle cx={p.x} cy={p.y} r={15} fill="none" stroke={palette.ink} strokeWidth={2} />}
              <Circle cx={p.x} cy={p.y} r={10} fill={c ?? '#FFFFFF'} stroke={c ? '#FFFFFF' : color.text.tertiary}
                strokeWidth={c ? 2.5 : 1.5} strokeDasharray={c ? undefined : '3 3'} />
              <SvgText x={p.x} y={p.y + 26} fontSize={11} fontWeight={on ? '700' : '500'} textAnchor="middle"
                fill={c ? palette.ink : color.text.tertiary}>{s.name}</SvgText>
            </G>
          );
        })}
      </Svg>
      {/* 누르는 영역은 SVG 위에 투명 버튼으로 (웹·안드로이드 모두 같은 동작) */}
      {SPOTS.map((s) => {
        const p = POS[s.key];
        return (
          <Pressable key={s.key} onPress={() => onSelect(s.key)} disabled={!colors[s.key]} accessibilityRole="button"
            accessibilityLabel={`${s.name}${colors[s.key] ? '' : ', 안 찍은 자리'}`}
            style={{ position: 'absolute', left: (p.x - 22) * scale, top: (p.y - 18) * scale, width: 44 * scale, height: 48 * scale }} />
        );
      })}
    </View>
  );
}
