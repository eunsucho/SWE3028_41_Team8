import { useState } from 'react';
import { Platform, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { SCORE_MAX, SCORE_MIN, VERDICT_BANDS } from '@/domain/symptoms';
import { color, palette } from '@/theme/tokens';

export type ChartSeries = {
  label: string;
  color: string;
  /** 이름·숫자 글자색 (노랑처럼 옅은 선은 진하게) */
  textColor: string;
  /** 40~100점 (높을수록 좋음). 비면 그 점은 건너뛴다 */
  values: (number | null)[];
  /** 마지막 점 옆 꼬리표 (예: "+6", "그대로") */
  endTag?: string | null;
  endTagTone?: 'better' | 'worse' | 'same';
};

export type ChartBand = { from: number; to: number | null; label: string; fill: string; text: string };

/**
 * Figma v3 변화 그래프: 판정 구간 배경 + 꺾은선 여러 개를 겹쳐 그린다.
 * 범례 대신 선 왼쪽에 이름을 바로 붙이고, 점마다 점수, 마지막 점 옆에 변화를 단다.
 */
export function LineChart({ series, xLabels, bands = [], height = 190, showValues = true, nextSlot = false }:
  { series: ChartSeries[]; xLabels: string[]; bands?: ChartBand[]; height?: number; showValues?: boolean; nextSlot?: boolean }) {
  const [w, setW] = useState(0);
  const n = Math.max(xLabels.length + (nextSlot ? 1 : 0), 2);
  const left = 54;
  const right = 40;
  const top = 20;
  const bottom = 26;
  const plotW = Math.max(0, w - left - right);
  const plotH = height - top - bottom;
  const x = (i: number) => left + 10 + ((plotW - 20) * i) / (n - 1);
  const y = (v: number) => top + plotH * (1 - (Math.min(SCORE_MAX, Math.max(SCORE_MIN, v)) - SCORE_MIN) / (SCORE_MAX - SCORE_MIN));

  // 선 이름이 겹치지 않게 첫 값 위치를 조금씩 밀어낸다
  const firstY = series.map((s) => {
    const v = s.values.find((p) => p != null);
    return v == null ? null : y(v);
  });

  return (
    <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ height }}>
      {w > 0 && (
        <Svg width={w} height={height} style={Platform.OS === 'web' ? ({ fontFamily: 'system-ui, sans-serif' } as object) : undefined}>
          {VERDICT_BANDS.map((b, i) => (
            <Rect key={b.label} x={left} y={y(b.to)} width={plotW} height={y(b.from) - y(b.to)}
              fill={i === 0 ? '#FFFFFF' : i === 1 ? color.bg.subtle : palette.pinkSubtle} />
          ))}
          {VERDICT_BANDS.map((b) => (
            <SvgText key={`l-${b.label}`} x={left + plotW - 4} y={y(b.from) - 4} fontSize={9} fill={color.text.tertiary} textAnchor="end">{b.label}</SvgText>
          ))}
          {bands.map((b) => {
            const x0 = x(b.from) - 6;
            const x1 = b.to == null ? left + plotW : x(b.to) + 6;
            return (
              <Rect key={`b-${b.label}-${b.from}`} x={x0} y={top - 16} width={Math.max(4, x1 - x0)} height={plotH + 16} fill={b.fill} />
            );
          })}
          {bands.map((b) => (
            <SvgText key={`bt-${b.label}-${b.from}`} x={x(b.from) - 2} y={top - 5} fontSize={10} fontWeight="700" fill={b.text}>{b.label}</SvgText>
          ))}
          <Line x1={left} x2={left + plotW} y1={top + plotH} y2={top + plotH} stroke={color.border.default} />
          {series.map((s, si) => {
            const pts = s.values.map((v, i) => (v == null ? null : { x: x(i), y: y(v), v })).filter((p): p is { x: number; y: number; v: number } => p != null);
            if (!pts.length) return null;
            const last = pts[pts.length - 1];
            const below = si % 2 === 1;
            const ny = firstY[si];
            const other = firstY[1 - si];
            // 두 선의 시작이 가까우면 위쪽 선 이름은 위로, 아래쪽 선 이름은 아래로 벌린다
            const close = ny != null && other != null && Math.abs(other - ny) < 22;
            const mid = close ? (ny! + other!) / 2 : 0;
            const upper = close ? (ny! < other! || (ny === other && si === 0)) : false;
            const nameY = ny == null ? 0 : close ? mid + (upper ? -11 : 11) : ny;
            return (
              <G key={s.label}>
                <SvgText x={0} y={nameY + 4} fontSize={12} fontWeight="700" fill={s.textColor}>{s.label}</SvgText>
                <Polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={s.color} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
                {nextSlot && (
                  <Line x1={last.x} y1={last.y} x2={x(n - 1)} y2={last.y} stroke={s.color} strokeOpacity={0.45} strokeWidth={2} strokeDasharray="4 4" />
                )}
                {pts.map((p, i) => (
                  <Circle key={i} cx={p.x} cy={p.y} r={p === last ? 5.5 : 4} fill={p === last ? s.color : '#FFFFFF'} stroke={s.color} strokeWidth={2.5} />
                ))}
                {showValues && pts.map((p, i) => (
                  <SvgText key={`v${i}`} x={p.x} y={below ? p.y + 17 : p.y - 9} fontSize={11} fontWeight={p === last ? '700' : '500'}
                    fill={p === last ? color.text.primary : color.text.secondary} textAnchor="middle">{String(Math.round(p.v))}</SvgText>
                ))}
                {s.endTag ? (
                  <SvgText x={last.x + 10} y={below ? last.y + 16 : last.y - 8} fontSize={11} fontWeight="700"
                    fill={s.endTagTone === 'better' ? palette.violet : s.endTagTone === 'worse' ? palette.rose : color.text.tertiary}>{s.endTag}</SvgText>
                ) : null}
              </G>
            );
          })}
          {xLabels.map((l, i) => (
            <SvgText key={`x${i}`} x={x(i)} y={height - 6} fontSize={10} fill={color.text.secondary} textAnchor="middle">{l}</SvgText>
          ))}
          {nextSlot && <SvgText x={x(n - 1)} y={height - 6} fontSize={10} fill={color.text.tertiary} textAnchor="middle">다음</SvgText>}
        </Svg>
      )}
    </View>
  );
}
