import { useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { Doppel, type Expression } from '@/components/Doppel';
import type { ScalpType } from '@/domain/scalpType';
import { GREASY, HAIR_OF, PINK, SKY, VIOLET, YELLOW } from './shapes';

/** 유형 장면에서의 기본 표정 */
export const FACE_OF: Record<ScalpType, Expression> = {
  oily: 'side', dry: 'sulk', sensitive: 'calm', dandruff: 'up', seborrheic: 'worry', inflammatory: 'sulk', hair_loss: 'hello', normal: 'joy',
};

type Scene = { id: string; w: number; h: number; fl: number; k: number };

function Grad({ id, stops }: { id: string; stops: [number, string][] }) {
  return <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">{stops.map(([o, c]) => <Stop key={o} offset={o} stopColor={c} />)}</LinearGradient>;
}

/** 해가 바닥에 비칠 만큼 번들거리는 저녁 (지성) / 같은 장면을 붉게 (지루성) */
function Glossy({ id, w, h, fl, k, red }: Scene & { red?: boolean }) {
  const cx = w / 2;
  const hz = fl - 26 * k;
  const R = 119 * k;
  return (
    <>
      <Defs>
        <Grad id={`${id}a`} stops={red ? [[0, '#E3D3FA'], [0.5, '#F8D9E8'], [1, '#FFDCDD']] : [[0, '#DCD2FC'], [0.5, '#EDDDF6'], [1, '#FFE9E0']]} />
        <Grad id={`${id}b`} stops={red ? [[0, '#FFF6EE'], [0.85, '#FFDCCB']] : [[0, '#FFFDF4'], [0.85, '#FFF2CB']]} />
        <Grad id={`${id}c`} stops={red ? [[0, '#EBC4DC'], [1, '#DDAFD6']] : [[0, '#D3C8F8'], [1, '#BFB0F3']]} />
        <ClipPath id={`${id}d`}><Rect x={0} y={0} width={w} height={hz} /></ClipPath>
      </Defs>
      <Rect width={w} height={h} fill={`url(#${id}a)`} />
      <G clipPath={`url(#${id}d)`}><Circle cx={cx} cy={fl - 34 * k} r={R} fill={`url(#${id}b)`} /></G>
      <Rect y={hz} width={w} height={h - hz} fill={`url(#${id}c)`} />
      {[[1.16, 36, 7, 0.9, 1], [0.7, 51, 6.5, 0.75, -1]].map(([q, y, t, op, s]) => (
        <Rect key={q} x={cx - R * q * 0.51 + s * 7 * k} y={hz + y * k} width={R * q * 1.02} height={t * k} rx={3.5 * k} fill={red ? '#FFEADB' : '#FFF2CB'} opacity={op} />
      ))}
    </>
  );
}

/** 눈 오는 언덕 (비듬성) */
function Snow({ id, w, h, fl, k }: Scene) {
  const flakes = [[0.12, 0.5, 4], [0.24, 0.46, 6.5], [0.36, 0.44, 3], [0.07, 0.66, 4.5], [0.62, 0.14, 5], [0.9, 0.58, 6], [0.94, 0.16, 3.4], [0.16, 0.82, 3], [0.84, 0.8, 4], [0.58, 0.36, 2.6], [0.68, 0.44, 3], [0.3, 0.62, 2.8]];
  return (
    <>
      <Defs><Grad id={`${id}a`} stops={[[0, '#C9D6FA'], [1, '#E3EEFF']]} /><Grad id={`${id}b`} stops={[[0, '#FFFFFF'], [1, '#E4EEFD']]} /></Defs>
      <Rect width={w} height={h} fill={`url(#${id}a)`} />
      <Circle cx={w * 0.79} cy={fl * 0.36} r={22 * k} fill="#FFFDF4" />
      <Path fill="#BBD3F8" d={`M0 ${fl - 34 * k} C${w * 0.2} ${fl - 78 * k} ${w * 0.42} ${fl - 70 * k} ${w * 0.62} ${fl - 30 * k} C${w * 0.76} ${fl - 58 * k} ${w * 0.9} ${fl - 60 * k} ${w} ${fl - 44 * k} V${h} H0Z`} />
      <Path fill={`url(#${id}b)`} d={`M0 ${fl - 6 * k} C${w * 0.28} ${fl - 30 * k} ${w * 0.7} ${fl - 30 * k} ${w} ${fl - 4 * k} V${h} H0Z`} />
      {flakes.map(([x, y, r]) => <Circle key={x} cx={w * x} cy={fl * y} r={r * k} fill="#FFFFFF" opacity={0.95} />)}
    </>
  );
}

/** 바람 부는 모래언덕 (건성) */
function Dunes({ id, w, h, fl, k }: Scene) {
  return (
    <>
      <Defs><Grad id={`${id}a`} stops={[[0, '#E0D8FA'], [1, '#FAF0EC']]} /><Grad id={`${id}b`} stops={[[0, '#FFF8F1'], [1, '#F6E8E6']]} /></Defs>
      <Rect width={w} height={h} fill={`url(#${id}a)`} />
      <Circle cx={w * 0.2} cy={fl * 0.5} r={21 * k} fill="#FFF4DC" />
      <Path fill="#E0D1F3" d={`M0 ${fl - 30 * k} C${w * 0.3} ${fl - 30 * k} ${w * 0.5} ${fl - 104 * k} ${w * 0.72} ${fl - 104 * k} C${w * 0.84} ${fl - 84 * k} ${w * 0.9} ${fl - 58 * k} ${w} ${fl - 50 * k} V${h} H0Z`} />
      <Path fill="#D2C0EC" d={`M${w * 0.72} ${fl - 104 * k} C${w * 0.62} ${fl - 70 * k} ${w * 0.78} ${fl - 44 * k} ${w * 0.64} ${fl} H${w} V${fl - 50 * k} C${w * 0.9} ${fl - 58 * k} ${w * 0.84} ${fl - 84 * k} ${w * 0.72} ${fl - 104 * k}Z`} />
      <Path fill={`url(#${id}b)`} d={`M0 ${fl - 22 * k} C${w * 0.35} ${fl - 34 * k} ${w * 0.7} ${fl - 8 * k} ${w} ${fl - 24 * k} V${h} H0Z`} />
      <G fill="none" strokeLinecap="round">
        {[0, 1, 2].map((j) => {
          const y = fl + (13 + j * 13) * k;
          return <Path key={j} stroke="#EAD5DC" strokeWidth={2.2 * k} d={`M${w * (0.06 + 0.1 * j)} ${y} C${w * 0.3} ${y - 7 * k} ${w * 0.45} ${y + 7 * k} ${w * 0.64} ${y} S${w * 0.86} ${y - 4 * k} ${w * (0.97 - 0.06 * j)} ${y}`} />;
        })}
        {[[0.6, 0.3, 0.26], [0.7, 0.38, 0.2]].map(([x, y, l]) => <Path key={x} stroke="#FFFFFF" strokeWidth={2.6 * k} opacity={0.75} d={`M${w * x} ${fl * y} h${w * l}`} />)}
      </G>
    </>
  );
}

/** 온천 뒤쪽 (민감성). 앞쪽 물은 캐릭터 위에 따로 그린다 */
function Spring({ id, w, h, fl, k }: Scene) {
  return (
    <>
      <Defs><Grad id={`${id}a`} stops={[[0, '#FFD9DF'], [1, '#FFF3EE']]} /><Grad id={`${id}b`} stops={[[0, '#FFE3E8'], [1, '#FFD3DC']]} /></Defs>
      <Rect width={w} height={h} fill={`url(#${id}a)`} />
      <Circle cx={w * 0.74} cy={fl * 0.47} r={22 * k} fill="#FFF6E4" />
      <Path fill="#D9BCDD" d={`M0 ${fl - 52 * k} C${w * 0.1} ${fl - 92 * k} ${w * 0.26} ${fl - 86 * k} ${w * 0.3} ${fl - 30 * k} H0Z`} />
      <Path fill="#CBABD6" d={`M${w * 0.74} ${fl - 30 * k} C${w * 0.76} ${fl - 78 * k} ${w * 0.94} ${fl - 80 * k} ${w} ${fl - 50 * k} V${fl - 30 * k}Z`} />
      <Rect y={fl - 34 * k} width={w} height={h - fl + 34 * k} fill={`url(#${id}b)`} />
    </>
  );
}
function SpringFront({ id, w, h, fl, k }: Scene) {
  const y = fl + 4 * k;
  return (
    <>
      <Defs><Grad id={`${id}f`} stops={[[0, '#FFD8E0'], [1, '#FBC4D1']]} /></Defs>
      <Path fill={`url(#${id}f)`} d={`M0 ${y} C${w * 0.18} ${y - 5 * k} ${w * 0.3} ${y + 6 * k} ${w / 2} ${y + 2 * k} C${w * 0.7} ${y - 3 * k} ${w * 0.86} ${y + 6 * k} ${w} ${y} V${h} H0Z`} />
      {[[-0.3, 18, 46], [0.26, 28, 60], [-0.08, 40, 36]].map(([dx, dy, l]) => <Rect key={dx} x={w * (0.5 + dx) - (l * k) / 2} y={y + dy * k} width={l * k} height={4.5 * k} rx={2.2 * k} fill="#FFFFFF" opacity={0.6} />)}
      {[[0.13, 0.75], [0.885, 0.6]].map(([x, o]) => (
        <Path key={x} fill="none" stroke="#FFFFFF" strokeLinecap="round" strokeWidth={7 * k} opacity={o}
          d={`M${w * x} ${fl - 64 * k} c${-16 * k} ${-22 * k} ${16 * k} ${-34 * k} 0 ${-58 * k} c${-12 * k} ${-18 * k} ${9 * k} ${-28 * k} 0 ${-42 * k}`} />
      ))}
    </>
  );
}

/** 작은 분화구가 봉긋봉긋 솟은 들판 (염증성) */
function Craters({ id, w, h, fl, k }: Scene) {
  // [가운데 x, 밑동 y, 높이, 밑동 반너비]
  const hills = [[0.13, -14, 62, 44], [0.88, -16, 78, 50], [0.69, -24, 40, 32]];
  return (
    <>
      <Defs><Grad id={`${id}a`} stops={[[0, '#D6CDFB'], [1, '#FBE4EE']]} /><Grad id={`${id}b`} stops={[[0, '#E9D8F6'], [1, '#D9C4EF']]} /><Grad id={`${id}c`} stops={[[0, '#F3C6DA'], [0.6, '#DFC3E8']]} /></Defs>
      <Rect width={w} height={h} fill={`url(#${id}a)`} />
      {hills.map(([hx, hy, H, r]) => {
        const x = w * hx;
        const b = fl + hy * k;
        const top = b - H * k;
        const t = r * 0.36 * k;
        return (
          <G key={hx}>
            <G fill="#FFFFFF" opacity={0.85}>
              <Circle cx={x - 4 * k} cy={top - 14 * k} r={8 * k} /><Circle cx={x + 7 * k} cy={top - 26 * k} r={11 * k} /><Circle cx={x - 5 * k} cy={top - 40 * k} r={7 * k} />
            </G>
            <Path fill={`url(#${id}c)`} d={`M${x - r * k} ${b + 6 * k} C${x - r * 0.56 * k} ${b - 4 * k} ${x - t * 1.25} ${top + H * 0.35 * k} ${x - t} ${top} H${x + t} C${x + t * 1.25} ${top + H * 0.35 * k} ${x + r * 0.56 * k} ${b - 4 * k} ${x + r * k} ${b + 6 * k}Z`} />
            <Ellipse cx={x} cy={top} rx={t} ry={t * 0.3} fill={PINK} />
          </G>
        );
      })}
      <Path fill={`url(#${id}b)`} d={`M0 ${fl - 16 * k} C${w * 0.3} ${fl - 32 * k} ${w * 0.7} ${fl - 26 * k} ${w} ${fl - 18 * k} V${h} H0Z`} />
      {[[0.2, 22, 9], [0.8, 30, 11], [0.56, 42, 7]].map(([x, y, r]) => <Ellipse key={x} cx={w * x} cy={fl + y * k} rx={r * k} ry={r * 0.42 * k} fill="#F0BFD6" />)}
    </>
  );
}

/** 잎이 몇 장 떨어지는 가을 들판 (탈모성). 잎은 머리카락 색 */
function Autumn({ id, w, h, fl, k }: Scene) {
  const leaf = 'M0 -9 C7 -6 8 4 0 10 C-8 4 -7 -6 0 -9Z';
  const leaves: [number, number, number, string][] = [[0.1, 0.62, 40, YELLOW], [0.3, 0.52, -30, PINK], [0.63, 0.5, 60, YELLOW], [0.7, 0.72, -50, VIOLET], [0.94, 0.78, 20, PINK]];
  const ground: [number, number, number, string][] = [[0.14, 20, 80, VIOLET], [0.82, 30, -70, YELLOW], [0.6, 42, 86, PINK]];
  const tx = w * 0.84;
  return (
    <>
      <Defs><Grad id={`${id}a`} stops={[[0, '#DCD4FB'], [1, '#FFF1E2']]} /><Grad id={`${id}b`} stops={[[0, '#FBEBD3'], [1, '#F3DCC6']]} /></Defs>
      <Rect width={w} height={h} fill={`url(#${id}a)`} />
      <Path fill="#EADBF0" d={`M0 ${fl - 30 * k} C${w * 0.2} ${fl - 74 * k} ${w * 0.5} ${fl - 66 * k} ${w} ${fl - 26 * k} V${h} H0Z`} />
      <Path fill="none" stroke="#B9A0C4" strokeLinecap="round" strokeWidth={7 * k} d={`M${tx} ${fl - 10 * k} V${fl - 92 * k} M${tx} ${fl - 56 * k} l${-18 * k} ${-18 * k} M${tx} ${fl - 66 * k} l${16 * k} ${-18 * k}`} />
      <G opacity={0.9}><Circle cx={tx - 20 * k} cy={fl - 92 * k} r={20 * k} fill="#FFE6A6" /><Circle cx={tx + 18 * k} cy={fl - 98 * k} r={22 * k} fill="#FFDC8A" /><Circle cx={tx - 2 * k} cy={fl - 118 * k} r={24 * k} fill="#FFE6A6" /></G>
      <Path fill={`url(#${id}b)`} d={`M0 ${fl - 12 * k} C${w * 0.3} ${fl - 28 * k} ${w * 0.7} ${fl - 24 * k} ${w} ${fl - 12 * k} V${h} H0Z`} />
      {leaves.map(([x, y, r, c]) => <Path key={x} d={leaf} fill={c} opacity={0.85} transform={`translate(${w * x} ${fl * y}) rotate(${r}) scale(${k})`} />)}
      {ground.map(([x, y, r, c]) => <Path key={x} d={leaf} fill={c} opacity={0.6} transform={`translate(${w * x} ${fl + y * k}) rotate(${r}) scale(${k})`} />)}
    </>
  );
}

/** 구름 조금, 꽃 핀 들판 (양호) */
function Meadow({ id, w, h, fl, k }: Scene) {
  const flowers: [number, number, string][] = [[0.09, 12, PINK], [0.2, 34, YELLOW], [0.9, 14, VIOLET], [0.78, 38, PINK], [0.5, 42, SKY]];
  return (
    <>
      <Defs><Grad id={`${id}a`} stops={[[0, '#CFDCFC'], [1, '#F3F1FF']]} /><Grad id={`${id}b`} stops={[[0, '#E6F3CE'], [1, '#D2E8B8']]} /></Defs>
      <Rect width={w} height={h} fill={`url(#${id}a)`} />
      <Circle cx={w * 0.84} cy={fl * 0.42} r={22 * k} fill="#FFF3C9" />
      {[[0.16, 0.5, 1], [0.66, 0.56, 0.7]].map(([x, y, s]) => (
        <G key={x} fill="#FFFFFF" opacity={0.95}>
          <Circle cx={w * x - 14 * k * s} cy={fl * y} r={11 * k * s} /><Circle cx={w * x + 2 * k * s} cy={fl * y - 7 * k * s} r={15 * k * s} /><Circle cx={w * x + 18 * k * s} cy={fl * y} r={11 * k * s} />
          <Rect x={w * x - 18 * k * s} y={fl * y} width={40 * k * s} height={11 * k * s} rx={5.5 * k * s} />
        </G>
      ))}
      <Path fill="#CFE6C4" d={`M0 ${fl - 28 * k} C${w * 0.22} ${fl - 62 * k} ${w * 0.5} ${fl - 58 * k} ${w * 0.66} ${fl - 30 * k} C${w * 0.8} ${fl - 48 * k} ${w * 0.92} ${fl - 46 * k} ${w} ${fl - 36 * k} V${h} H0Z`} />
      <Path fill={`url(#${id}b)`} d={`M0 ${fl - 12 * k} C${w * 0.3} ${fl - 28 * k} ${w * 0.7} ${fl - 26 * k} ${w} ${fl - 10 * k} V${h} H0Z`} />
      {flowers.map(([x, y, c]) => (
        <G key={x}>
          {[0, 1, 2, 3, 4].map((i) => <Circle key={i} cx={w * x + Math.sin(i * 1.257) * 4.6 * k} cy={fl + y * k - Math.cos(i * 1.257) * 4.6 * k} r={3.2 * k} fill={c} />)}
          <Circle cx={w * x} cy={fl + y * k} r={2.6 * k} fill="#FFFFFF" />
        </G>
      ))}
    </>
  );
}

/**
 * 두피 유형마다 다른 장면 + 그 안에 앉은 두플갱어. 결과 화면과 홈 카드가 같이 쓴다.
 * floor = 캐릭터가 앉는 높이(위에서), body = 몸 너비
 */
export function TypeWorld({ type, width, height, floor, body, expr, hop, greasy, radius = 0, children }: {
  type: ScalpType; width: number; height: number; floor: number; body: number; expr?: Expression; hop?: number; /** 기름기가 집중 관리: 머리가 처진다 */ greasy?: boolean; radius?: number; children?: ReactNode;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const k = body / 170;
  const p: Scene = { id, w: width, h: height, fl: floor, k };
  const hair = greasy ? { style: 'droop' as const, colors: GREASY } : HAIR_OF[type];
  const sink = type === 'sensitive' ? 26 * k : 0; // 온천에는 몸을 조금 담근다
  return (
    <View style={{ width, height, borderRadius: radius, overflow: 'hidden' }}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        {type === 'oily' && <Glossy {...p} />}
        {type === 'seborrheic' && <Glossy {...p} red />}
        {type === 'dandruff' && <Snow {...p} />}
        {type === 'dry' && <Dunes {...p} />}
        {type === 'sensitive' && <Spring {...p} />}
        {type === 'inflammatory' && <Craters {...p} />}
        {type === 'hair_loss' && <Autumn {...p} />}
        {type === 'normal' && <Meadow {...p} />}
      </Svg>
      <View style={{ position: 'absolute', left: (width - body) / 2, bottom: height - floor - sink }}>
        <Doppel width={body} expr={expr ?? FACE_OF[type]} hair={hair.style} colors={hair.colors} hop={hop}
          snow={type === 'dandruff'} blush={type === 'sensitive' || type === 'seborrheic'} shadow={type === 'sensitive' ? 0 : 0.3} />
      </View>
      {type === 'sensitive' && <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none"><SpringFront {...p} /></Svg>}
      {children}
    </View>
  );
}
