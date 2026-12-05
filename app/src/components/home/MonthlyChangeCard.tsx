import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { Text } from '@/components/ui';
import type { Observation } from '@/data';
import { monthlyAverages, monthlyHeadline } from '@/domain/detail';
import { degreeLevel } from '@/domain/scalpDegree';
import { SYMPTOM, VERDICT, type SymptomKey } from '@/domain/symptoms';
import { color, palette, space } from '@/theme/tokens';

// 그래프 크기 (Figma 19번 H1 '월별 꺾은선' 280×130)
const W = 280;
const H = 130;
const BASE = 100; // 가로축 높이
const TOP = 30; // 정도 3의 높이
const xOf = (i: number, n: number) => 20 + (n > 1 ? (i * 240) / (n - 1) : 120);
const yOf = (avg: number) => BASE - 10 - (avg / 3) * (BASE - 10 - TOP);

/**
 * 홈 월별 변화 (Figma 19번 H1): 측정 기준 = 한 달. 한 증상(지금 가장 눈에 띄는 것)의 달별 평균 꺾은선,
 * 맨 처음·마지막 점에 단계 말, 제목은 기록 있는 첫 달과 마지막 달을 흔들림 기준으로 비교.
 */
export function MonthlyChangeCard({ observations, symptom, where }: { /** 한 자리로만 계산했으면 그 자리 이름 */ where?: string; observations: Observation[]; symptom: SymptomKey }) {
  const pts = monthlyAverages(observations, symptom, new Date());
  const title = monthlyHeadline(pts, symptom);
  const ink = SYMPTOM[symptom].color;
  const has = pts.map((p, i) => ({ ...p, i })).filter((p) => p.avg != null);
  const firstI = has[0]?.i;
  const lastI = has[has.length - 1]?.i;

  return (
    <View style={s.card}>
      <View style={s.head}>
        <Text variant="headline">월별 변화</Text>
        <Pressable onPress={() => router.push('/records')} hitSlop={8} accessibilityRole="button">
          <Text variant="caption" color={color.text.secondary}>전체 ›</Text>
        </Pressable>
      </View>
      <Text style={s.title}>{title}</Text>
      <Svg width="100%" height={undefined} viewBox={`0 0 ${W} ${H}`} style={{ aspectRatio: W / H }}
        accessibilityLabel={`${SYMPTOM[symptom].label} 달별 평균: ${pts.map((p) => `${p.label} ${p.avg == null ? '기록 없음' : VERDICT[degreeLevel(p.avg)]}`).join(', ')}`}>
        <Line x1={0} y1={BASE} x2={W} y2={BASE} stroke={color.border.default} strokeWidth={1} />
        {has.length > 1 && (
          <Polyline points={has.map((p) => `${xOf(p.i, pts.length)},${yOf(p.avg!)}`).join(' ')} fill="none" stroke={ink} strokeWidth={2.5} strokeLinejoin="round" />
        )}
        {has.map((p) => {
          const last = p.i === lastI;
          const x = xOf(p.i, pts.length);
          const y = yOf(p.avg!);
          return (
            <G key={p.key}>
              <Circle cx={x} cy={y} r={last ? 7 : 4} fill={last ? ink : '#FFFFFF'} stroke={ink} strokeWidth={2} />
              {(p.i === firstI || last) && (
                <SvgText x={last ? Math.min(x + 8, W) : Math.max(x - 8, 0)} y={y - 12} textAnchor={last ? 'end' : 'start'} fontSize={12} fontWeight="700" fill={last ? palette.ink : color.text.secondary}>
                  {VERDICT[degreeLevel(p.avg!)]}
                </SvgText>
              )}
            </G>
          );
        })}
        {pts.map((p, i) => (
          <SvgText key={p.key} x={xOf(i, pts.length)} y={BASE + 20} textAnchor="middle" fontSize={12}
            fontWeight={i === pts.length - 1 ? '700' : '500'} fill={i === pts.length - 1 ? palette.ink : color.text.secondary}>
            {p.label}
          </SvgText>
        ))}
      </Svg>
      <Text variant="caption" color={color.text.secondary}>{`${SYMPTOM[symptom].label} · 한 달 동안 찍은 ${where ? `${where} ` : ''}기록의 평균`}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: space.md, gap: 10 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, lineHeight: 28, fontWeight: '700', color: palette.ink, letterSpacing: -0.3 },
});
