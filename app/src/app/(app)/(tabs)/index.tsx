import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MULTI_SPOT } from '@/capture/spots';
import { openCapture } from '@/capture/openCapture';
import { LivelyCharacter } from '@/components/Art';
import { WeekStrip } from '@/components/Stamps';
import { LineChart, type ChartBand } from '@/components/LineChart';
import { ScalpThumb } from '@/components/ScalpImage';
import { Button, Pill, Screen, SectionGap, Text } from '@/components/ui';
import { backend, type Experiment, type Observation } from '@/data';
import { experimentProgress, parseLocalDate, toLocalDateString } from '@/domain/experiment';
import { daysSince, formatDate } from '@/domain/format';
import { TYPE_NAME } from '@/domain/scalpDegree';
import { recommendFor, useCatalogVersion } from '@/data/catalog';
import { changeWord, isNoticeable, score100, SYMPTOM, SYMPTOMS, symptomDegrees, todayHeadline, verdictOf } from '@/domain/symptoms';
import { color, palette, radius, space } from '@/theme/tokens';

const SHOW = 8;
// 눈에 띄는 것 카드 바탕색 (증상 색의 옅은 판)
const SUBTLE: Record<string, string> = { oil: palette.yellowSubtle, redness: palette.pinkSubtle, flake: color.bg.muted, dandruff: palette.lavender, bump: palette.lavender };

/** 홈 = 내 두피: 오늘 상태 → 지금까지(긴 추이) → 지난 촬영. 기록 탭을 합쳤다 */
export default function Home() {
  const [list, setList] = useState<Observation[] | null>(null);
  const [exps, setExps] = useState<Experiment[]>([]);
  useCatalogVersion();

  useFocusEffect(
    useCallback(() => {
      backend.listObservations(50).then(setList).catch(() => setList([]));
      backend.listExperiments().then(setExps).catch(() => {});
    }, []),
  );

  const done = (list ?? []).filter((o) => o.status === 'done' && o.result);
  const latest = done[0] ?? null;
  const running = exps.find((e) => e.status === 'running') ?? null;
  const progress = running ? experimentProgress(running) : null;
  const shotToday = latest ? daysSince(latest.created_at) === 0 : false;

  if (list && !latest) {
    return (
      <Screen>
        <View style={s.hero}><LivelyCharacter type="normal" size={200} /></View>
        <Text variant="title1">{'첫 두피 기록을\n남겨볼까요?'}</Text>
        <Text color={color.text.secondary}>{MULTI_SPOT ? '현미경을 연결하고 머리 다섯 곳을 차례로 찍어요. 몇 곳만 찍고 멈춰도 돼요.' : '현미경을 연결하고 정수리 한 곳을 찍으면 돼요. 1분이면 끝나요.'}</Text>
        <Button label="두피 찍기" icon="camera" onPress={openCapture} />
      </Screen>
    );
  }
  if (!latest) return <Screen><View /></Screen>;

  const type = latest.result?.scalp_type ?? 'normal';
  const deg = symptomDegrees(latest.result);
  const today = todayHeadline(deg);
  const todayLine = `오늘은 ${today.title.replace('\n', ' ')}. ${today.rest}`;
  // 가장 두드러진 증상 하나 (없으면 null)
  const topSym = SYMPTOMS.filter((sy) => isNoticeable(deg[sy.key])).sort((x, y) => (deg[y.key] ?? 0) - (deg[x.key] ?? 0))[0];
  const top = topSym ? { ...topSym, subtle: SUBTLE[topSym.key] } : null;

  // 지금까지: 최근 기록 SHOW개 (오래된 순), 주목 두 가지
  const series = done.slice(0, SHOW).reverse();
  const focus = recommendFor(type).focus;
  const bands: ChartBand[] = exps.flatMap((e) => {
    const idx = series.map((o, i) => ({ i, d: toLocalDateString(new Date(o.created_at)) })).filter(({ d }) => d >= e.start_at && d <= e.end_at).map(({ i }) => i);
    if (!idx.length) return [];
    const habit = e.change_type === 'habit';
    return [{ from: idx[0], to: e.status === 'running' ? null : idx[idx.length - 1], label: (e.product_name || e.title).slice(0, 8),
      fill: habit ? palette.yellowSubtle : palette.lavender, text: habit ? palette.yellowText : palette.violet }];
  });
  const first = symptomDegrees(series[0]?.result)[focus[0]];
  const last = deg[focus[0]];
  const trend = series.length >= 2 && first != null && last != null ? changeWord(first, last) : null;

  return (
    <Screen>
      <View style={s.hero}><LivelyCharacter type={type} size={220} /></View>
      <Text variant="caption" color={color.text.secondary}>내 두피 유형</Text>
      <Text variant="title1" style={{ fontSize: 30, lineHeight: 38, marginTop: -space.sm }}>{TYPE_NAME[type]}</Text>
      <Text color={color.text.secondary}>{todayLine}</Text>

      <WeekStrip observations={done} />

      {/* 카드: 해보기(크게) · 다음 촬영 · 눈에 띄는 것 */}
      <View style={s.bento}>
        <Pressable onPress={() => (running ? router.navigate('/experiment') : router.push('/experiments/new'))} accessibilityRole="button"
          style={[s.card, s.cardBig]}>
          <Text variant="caption" color={palette.violet} style={{ fontWeight: '700' }}>해보기</Text>
          <Text variant="headline" numberOfLines={2}>{running ? running.product_name || running.title : '샴푸·습관 바꿔 보기'}</Text>
          {running && progress ? (
            <>
              <View style={s.weeks}>
                {Array.from({ length: Math.max(1, Math.ceil(progress.totalDays / 7)) }, (_, i) => (
                  <View key={i} style={[s.weekBar, i < Math.ceil(progress.day / 7) && { backgroundColor: palette.violet }]} />
                ))}
              </View>
              <Text variant="caption" color={color.text.secondary}>{`${Math.ceil(progress.day / 7)}주째`}</Text>
            </>
          ) : (
            <Text variant="caption" color={color.text.secondary}>4주 동안 같은 조건으로 비교</Text>
          )}
        </Pressable>
        <View style={{ flex: 1, gap: space.xs }}>
          <Pressable onPress={openCapture} accessibilityRole="button" style={[s.card, { backgroundColor: palette.ink }]}>
            <Text variant="caption" color={palette.violetPale}>다음 촬영</Text>
            <Text variant="bodyStrong" color="#FFFFFF" style={{ fontWeight: '700' }}>
              {running && progress ? (progress.isShootDay && !shotToday ? '오늘' : progress.nextShootDate ? daysUntil(progress.nextShootDate) : '해보기 끝') : '언제든'}
            </Text>
          </Pressable>
          <View style={[s.card, { backgroundColor: top ? top.subtle : color.bg.subtle }]}>
            <Text variant="caption" color={top ? top.text : color.text.secondary}>눈에 띄는 것</Text>
            <Text variant="bodyStrong" color={top ? top.text : color.text.primary} style={{ fontWeight: '700' }}>{top ? `${top.label} ${verdictOf(deg[top.key] ?? 0)}` : '없음'}</Text>
          </View>
        </View>
      </View>

      {series.length >= 2 && (
        <>
          <SectionGap />
          <Text variant="title2">지금까지</Text>
          {trend && (
            <Text variant="caption" color={color.text.secondary} style={{ marginTop: -space.sm }}>
              {`${series.length}번 찍는 동안 ${SYMPTOM[focus[0]].label}${trend.tone === 'same' ? '는 그대로예요' : `가 ${trend.word}`}`}
            </Text>
          )}
          <LineChart
            xLabels={series.map((o, i) => (i === 0 || i === series.length - 1 || series.length <= 5 ? shortDate(o.created_at) : ''))}
            bands={bands}
            series={focus.map((k) => ({
              label: SYMPTOM[k].label, color: SYMPTOM[k].color, textColor: SYMPTOM[k].text,
              values: series.map((o) => {
                const v = symptomDegrees(o.result)[k];
                return v == null ? null : score100(v);
              }),
            }))}
            showValues={false}
          />
          {bands.length > 0 && <Text variant="micro" color={color.text.tertiary}>색 띠는 해본 기간이에요.</Text>}
        </>
      )}

      <SectionGap />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text variant="title2">지난 촬영</Text>
        <Text variant="caption" color={color.text.secondary}>{`${(list ?? []).length}번`}</Text>
      </View>
      {(list ?? []).slice(0, 4).map((o) => {
        const exp = exps.find((e) => e.id === o.experiment_id);
        const d = symptomDegrees(o.result);
        const top = SYMPTOMS.reduce((a, b) => ((d[b.key] ?? 0) > (d[a.key] ?? 0) ? b : a), SYMPTOMS[0]);
        const line = o.status !== 'done' ? (o.status === 'error' ? '분석하지 못했어요' : '분석 중이에요')
          : `${TYPE_NAME[o.result?.scalp_type ?? 'normal']} · ${isNoticeable(d[top.key]) ? `${top.label} ${verdictOf(d[top.key] ?? 0)}` : '괜찮아요'}`;
        return (
          <Pressable key={o.id} onPress={() => router.push(o.status === 'done' ? `/report/${o.id}` : `/analyzing/${o.id}`)} style={s.row} accessibilityRole="button">
            <ScalpThumb imagePath={o.image_path} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{formatDate(o.created_at)}</Text>
              <Text variant="caption" color={color.text.secondary}>{line}</Text>
              {exp && (
                <Pill label={exp.product_name || exp.title} bg={exp.change_type === 'habit' ? palette.yellowSubtle : palette.lavender}
                  fg={exp.change_type === 'habit' ? palette.yellowText : palette.violet} />
              )}
            </View>
            <Text variant="headline" color={color.text.tertiary}>›</Text>
          </Pressable>
        );
      })}
      {(list ?? []).length > 4 && (
        <Pressable onPress={() => router.push('/history')} accessibilityRole="link">
          <Text variant="label" style={{ fontWeight: '700' }}>전체 촬영 보기  ›</Text>
        </Pressable>
      )}
    </Screen>
  );
}

function shortDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function daysUntil(d: Date) {
  const n = Math.round((parseLocalDate(toLocalDateString(d)).getTime() - parseLocalDate(toLocalDateString(new Date())).getTime()) / 86_400_000);
  return n <= 0 ? '오늘' : n === 1 ? '내일' : n % 7 === 0 ? `${n / 7}주 뒤` : `${n}일 뒤`;
}

const s = StyleSheet.create({
  hero: { backgroundColor: palette.lavender, marginHorizontal: -space.lg, marginTop: -space.xs, height: 250, alignItems: 'center', justifyContent: 'flex-end',
    borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl, overflow: 'hidden' },
  bento: { flexDirection: 'row', gap: space.xs },
  card: { borderRadius: radius.lg, padding: space.md, gap: 2 },
  cardBig: { flex: 1.15, backgroundColor: palette.lavender, minHeight: 150 },
  weeks: { flexDirection: 'row', gap: 3, marginTop: 'auto', marginBottom: 4 },
  weekBar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: palette.lavenderStrong },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xs, borderBottomWidth: 1, borderBottomColor: color.border.default },
});
