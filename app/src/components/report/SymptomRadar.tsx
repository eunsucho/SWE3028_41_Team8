import { View } from 'react-native';
import type { ReactNode } from 'react';
import Svg, { Circle, Line, Polygon, Text as SvgText, TSpan } from 'react-native-svg';

import { Text } from '@/components/ui';
import { degreeLevel } from '@/domain/scalpDegree';
import { changeWord, DISPLAY_SYMPTOMS as SYMPTOMS, type DisplayScores } from '@/domain/symptoms';
import { color, palette } from '@/theme/tokens';

// 홈 막대와 같은 말
const LEVEL_WORD = ['양호', '주의', '관리 필요', '집중 관리'] as const;

const VW = 360; // viewBox 가로 (양옆 글씨 자리)
const VH = 344; // 꼭짓점이 여섯이라 아래 꼭짓점 글씨 자리를 더 둔다
const C = VW / 2;
const CY = VH / 2 + 6;
const R = 92; // 정도 3(집중 관리)의 반지름
const LABEL_R = R + 34;
const MIN = 0.1; // 정도 0이어도 점이 가운데에 몰려 사라지지 않게

function angle(i: number) {
  return ((-90 + (360 / SYMPTOMS.length) * i) * Math.PI) / 180;
}
function point(i: number, r: number) {
  return { x: C + r * Math.cos(angle(i)), y: CY + r * Math.sin(angle(i)) };
}
function radiusOf(v: number | null | undefined) {
  const t = Math.max(0, Math.min(1, (v ?? 0) / 3));
  return R * (MIN + (1 - MIN) * t);
}
function poly(rs: number[]) {
  return rs.map((r, i) => { const p = point(i, r); return `${p.x},${p.y}`; }).join(' ');
}

/**
 * 증상 다섯 가지 + 탈모를 육각형으로 (상세 리포트·손님 웹 리포트).
 * 꼭짓점 = 기름기·붉은기·각질·비듬·뾰루지·탈모, 바깥쪽일수록 증상이 많아요. 안쪽 선 = 주의·관리 필요·집중 관리 경계(정도 1·2·3).
 * 채운 모양 = 오늘, 점선 = 비교 기록(지난번/처음). 변화 말은 흔들림 기준을 넘을 때만.
 */
export function SymptomRadar({ deg, prev, prevLabel = '지난번', compact = false }: { deg: DisplayScores; prev?: DisplayScores; prevLabel?: string; compact?: boolean }) {
  const now = SYMPTOMS.map((sy) => radiusOf(deg[sy.key]));
  const before = prev ? SYMPTOMS.map((sy) => radiusOf(prev[sy.key])) : null;
  const a11y = SYMPTOMS.map((sy) => {
    const v = deg[sy.key];
    if (v == null) return `${sy.label} 없음`;
    const p = prev?.[sy.key];
    const ch = p != null ? changeWord(p, v) : null;
    return `${sy.label} ${LEVEL_WORD[degreeLevel(v)]}${ch && ch.tone !== 'same' ? `, ${prevLabel}보다 ${ch.word}` : ''}`;
  }).join('. ');

  return (
    <View style={{ alignItems: 'center' }} accessible accessibilityLabel={a11y}>
      <Svg width="100%" height={undefined} viewBox={`0 0 ${VW} ${VH}`} style={{ maxWidth: compact ? 260 : 400, aspectRatio: VW / VH }}>
        {[1, 2, 3].map((lv) => (
          <Polygon key={lv} points={poly(SYMPTOMS.map(() => radiusOf(lv)))} fill={lv === 3 ? palette.lavender : 'none'}
            stroke={color.border.default} strokeWidth={1} />
        ))}
        {SYMPTOMS.map((sy, i) => {
          const p = point(i, R);
          return <Line key={sy.key} x1={C} y1={CY} x2={p.x} y2={p.y} stroke={color.border.default} strokeWidth={1} />;
        })}
        {before && <Polygon points={poly(before)} fill="none" stroke={color.text.secondary} strokeWidth={1.5} strokeDasharray="4 4" />}
        <Polygon points={poly(now)} fill={palette.violet} fillOpacity={0.22} stroke={palette.violet} strokeWidth={2.5} strokeLinejoin="round" />
        {SYMPTOMS.map((sy, i) => {
          const p = point(i, now[i]);
          return <Circle key={sy.key} cx={p.x} cy={p.y} r={5} fill={sy.color} stroke="#FFFFFF" strokeWidth={1.5} />;
        })}
        {SYMPTOMS.map((sy, i) => {
          const p = point(i, LABEL_R);
          const v = deg[sy.key];
          const pv = prev?.[sy.key];
          const ch = v != null && pv != null ? changeWord(pv, v) : null;
          const anchor = Math.abs(p.x - C) < 8 ? 'middle' : p.x > C ? 'start' : 'end';
          const x = anchor === 'start' ? p.x - 14 : anchor === 'end' ? p.x + 14 : p.x;
          const y = i === 0 ? p.y - 6 : p.y;
          return (
            compact ? (
              <SvgText key={sy.key} x={x} y={y + 5} textAnchor={anchor} fontSize={14} fontWeight="700"
                fill={ch && ch.tone !== 'same' ? (ch.tone === 'better' ? palette.violet : palette.rose) : palette.ink}>{sy.label}</SvgText>
            ) : (
            <SvgText key={sy.key} x={x} y={y} textAnchor={anchor} fontSize={13} fontWeight="700" fill={palette.ink}>
              <TSpan x={x}>{sy.label}</TSpan>
              <TSpan x={x} dy={16} fontSize={12} fontWeight="600" fill={palette.ink}>{v == null ? '—' : LEVEL_WORD[degreeLevel(v)]}</TSpan>
              {ch && ch.tone !== 'same' && (
                <TSpan x={x} dy={15} fontSize={11} fontWeight="700" fill={ch.tone === 'better' ? palette.violet : palette.rose}>{ch.word}</TSpan>
              )}
            </SvgText>
            )
          );
        })}
      </Svg>
      {!compact && <View style={{ flexDirection: 'row', gap: 14, marginTop: -4 }}>
        <Legend swatch={<View style={{ width: 14, height: 10, borderRadius: 3, backgroundColor: palette.violet, opacity: 0.6 }} />} label="오늘" />
        {prev && <Legend swatch={<View style={{ width: 14, height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: color.text.secondary }} />} label={prevLabel} />}
        <Text variant="micro">바깥쪽일수록 증상이 많아요</Text>
      </View>}
    </View>
  );
}

function Legend({ swatch, label }: { swatch: ReactNode; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {swatch}
      <Text variant="micro">{label}</Text>
    </View>
  );
}
