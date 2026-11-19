import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import type { Experiment, ExperimentDetail } from '@/data';
import { ingredient } from '@/data/catalog';
import type { IngredientKey } from '@/data/ingredients';
import type { Product } from '@/data/products';
import { addDays, experimentProgress, formatShortDate, parseLocalDate, summarizeExperiment, toLocalDateString } from '@/domain/experiment';
import { changeWord, score100, SYMPTOM, symptomDegrees, type SymptomKey } from '@/domain/symptoms';
import { color, palette, radius, space } from '@/theme/tokens';
import { Illustration, ILLUS_OF } from './Art';
import { Icon } from './Icon';
import { Pill, Text } from './ui';

const CARD_H = 440;

export function progressPhrase(day: number, total: number, finished: boolean): string {
  const weeks = Math.round(total / 7);
  if (finished) return `${weeks}주를 다 해봤어요`;
  const r = day / total;
  return `${weeks}주 중 ${r < 0.35 ? '이제 막 시작했어요' : r < 0.65 ? '절반 왔어요' : '거의 다 왔어요'}`;
}

/** 해보기 첫 화면의 큰 카드. 누르면 뒤집혀서 며칠째인지·찍은 날·한 줄 그래프가 나온다 */
export function ExperimentFlipCard({ exp, detail, product, focus }:
  { exp: Experiment; detail: ExperimentDetail | null; product: Product | null; focus: SymptomKey }) {
  const [back, setBack] = useState(false);
  const [anim] = useState(() => new Animated.Value(0));
  const p = experimentProgress(exp);
  const name = exp.product_name || exp.title;

  function flip() {
    Animated.timing(anim, { toValue: back ? 0 : 1, duration: 400, useNativeDriver: true }).start();
    setBack(!back);
  }
  const [front, rear] = useMemo(() => [
    { transform: [{ perspective: 1000 }, { rotateY: anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] },
    { transform: [{ perspective: 1000 }, { rotateY: anim.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] }) }] },
  ], [anim]);

  return (
    <Pressable onPress={flip} accessibilityRole="button" accessibilityLabel={back ? '앞면 보기' : '지금까지 보기'} style={{ height: CARD_H }}>
      <Animated.View style={[s.card, front]} pointerEvents={back ? 'none' : 'auto'}>
        <Pill label="● 진행 중" bg={palette.lavender} fg={palette.violet} />
        <Text variant="title1" style={{ fontSize: 30, lineHeight: 38, marginTop: space.xs }} numberOfLines={2}>{name}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <Text variant="headline" color={palette.violet}>{`${p.day}일째`}</Text>
          <Text variant="label" color={color.text.secondary}>{`· ${formatShortDate(parseLocalDate(exp.start_at))}부터`}</Text>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Illustration name={ILLUS_OF[exp.change_type]} size={230} />
        </View>
        <View style={s.hint}>
          <Icon name="flip" size={14} color={palette.violet} />
          <Text variant="caption" color={palette.violet}>눌러서 지금까지 보기</Text>
        </View>
      </Animated.View>

      <Animated.View style={[s.card, s.abs, rear]} pointerEvents={back ? 'auto' : 'none'}>
        <CardBack exp={exp} detail={detail} product={product} focus={focus} />
      </Animated.View>
    </Pressable>
  );
}

function CardBack({ exp, detail, product, focus }: { exp: Experiment; detail: ExperimentDetail | null; product: Product | null; focus: SymptomKey }) {
  const p = experimentProgress(exp);
  const start = parseLocalDate(exp.start_at);
  const obs = detail?.observations ?? [];
  const shotDays = new Set(obs.map((o) => toLocalDateString(new Date(o.created_at))));
  const today = toLocalDateString(new Date());
  const scheduled = new Set(exp.schedule_days);
  const dots = Array.from({ length: p.totalDays }, (_, i) => {
    const d = addDays(start, i);
    const key = toLocalDateString(d);
    const kind = shotDays.has(key) ? 'shot' : key < today ? 'past' : scheduled.has(d.getDay()) ? 'plan' : 'left';
    return { key, kind, today: key === today };
  });
  const D = p.totalDays > 28 ? 14 : 18;

  // 한 줄 그래프: 주목 증상의 기록별 점수
  const summary = detail ? summarizeExperiment(detail.observations, detail.baselineIds) : null;
  const sym = SYMPTOM[focus];
  const series = (summary ? [...detail!.observations.filter((o) => detail!.baselineIds.includes(o.id) && o.result).slice(0, 1), ...summary.comparable] : [])
    .map((o) => symptomDegrees(o.result)[focus])
    .filter((v): v is number => v != null);
  const b = summary?.baseline[sym.type];
  const c = summary?.current[sym.type];
  const sentence = b != null && c != null
    ? (() => { const ch = changeWord(b, c, summary!.threshold); return ch.tone === 'same' ? `${sym.label}는 아직 그대로예요` : `${sym.label}가 ${ch.word}`; })()
    : '두 번 더 찍으면 변화를 보여드려요';

  const ings: IngredientKey[] = product ? product.look : [];

  return (
    <View style={{ flex: 1 }}>
      <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }} numberOfLines={1}>{exp.product_name || exp.title}</Text>
      <Text variant="display" style={{ marginTop: 2 }}>{`${p.day}일째`}</Text>
      <Text variant="label" color={color.text.secondary}>{progressPhrase(p.day, p.totalDays, p.finished)}</Text>

      {ings.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 6, marginTop: space.sm }}>
          {ings.slice(0, 2).map((k) => {
            const ing = ingredient(k);
            return ing ? (
              <View key={k} style={s.chip}>
                {ing.icon ? <Image source={ing.icon} style={{ width: 18, height: 18 }} /> : null}
                <Text variant="micro" style={{ fontWeight: '600' }}>{ing.name}</Text>
              </View>
            ) : null;
          })}
          {ings.length > 2 && <View style={s.chip}><Text variant="micro" color={color.text.secondary}>{`+${ings.length - 2}`}</Text></View>}
        </View>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: space.md, width: 7 * D + 6 * 10 + 8 }}>
        {dots.map((d) => (
          <View key={d.key} style={[{ width: D, height: D, borderRadius: D / 2 },
            d.kind === 'shot' ? { backgroundColor: palette.pink }
              : d.kind === 'past' ? { backgroundColor: palette.lavenderStrong }
                : d.kind === 'plan' ? { borderWidth: 1.5, borderColor: palette.pink, borderStyle: 'dashed' }
                  : { backgroundColor: color.bg.subtle },
            d.today && { borderWidth: 2, borderColor: palette.ink }]} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xs }}>
        {[['찍은 날', palette.pink], ['지난 날', palette.lavenderStrong], ['남은 날', color.bg.subtle]].map(([l, c]) => (
          <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} />
            <Text variant="micro" color={color.text.secondary}>{l}</Text>
          </View>
        ))}
      </View>

      <View style={{ height: 1, backgroundColor: color.border.default, marginVertical: space.sm }} />
      <Text variant="bodyStrong">{sentence}</Text>
      <Sparkline values={series.map(score100)} stroke={sym.color} />
      <View style={{ flex: 1 }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pressable onPress={() => router.push(`/experiments/${exp.id}`)} accessibilityRole="link" hitSlop={8}>
          <Text variant="label" style={{ fontWeight: '700' }}>자세히 보기  ›</Text>
        </Pressable>
        <Icon name="flip" size={18} color={palette.violet} />
      </View>
    </View>
  );
}

function Sparkline({ values, stroke }: { values: number[]; stroke: string }) {
  const W = 260;
  const H = 44;
  if (values.length < 2) return <View style={{ height: H }} />;
  const lo = Math.min(...values) - 6;
  const hi = Math.max(...values) + 6;
  const x = (i: number) => 6 + ((W - 40) * i) / (values.length - 1);
  const y = (v: number) => 4 + (H - 8) * (1 - (v - lo) / (hi - lo));
  const last = values.length - 1;
  return (
    <Svg width={W} height={H}>
      <Polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={stroke} strokeWidth={2.5} strokeLinejoin="round" />
      <Line x1={x(last)} y1={y(values[last])} x2={W - 6} y2={y(values[last])} stroke={stroke} strokeOpacity={0.4} strokeWidth={2} strokeDasharray="4 4" />
      {values.map((v, i) => <Circle key={i} cx={x(i)} cy={y(v)} r={i === last ? 4.5 : 3.5} fill={i === last ? stroke : '#FFFFFF'} stroke={stroke} strokeWidth={2} />)}
    </Svg>
  );
}

const s = StyleSheet.create({
  card: { height: CARD_H, borderRadius: radius.xl, borderWidth: 2.5, borderColor: palette.violetSoft, backgroundColor: '#FFFFFF', padding: space.lg, backfaceVisibility: 'hidden' },
  abs: { position: 'absolute', top: 0, left: 0, right: 0 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', backgroundColor: palette.lavender, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: color.bg.subtle, paddingLeft: 5, paddingRight: 9, paddingVertical: 4, borderRadius: radius.full },
});
