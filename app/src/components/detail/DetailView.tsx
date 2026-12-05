import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Polyline, Text as SvgText } from 'react-native-svg';

import { placesWord, type SpotKey } from '@/capture/spots';
import { Doppel } from '@/components/Doppel';
import { COLOR_OF, HAIR_OF } from '@/components/doppel/shapes';
import { Icon } from '@/components/Icon';
import { Gradient, PhotoFrame } from '@/components/onboarding/kit';
import { hexPoint, HEX_R, Shape, TONE_TEXT } from '@/components/result/Hexagon';
import { Button, MedicalNote, Text } from '@/components/ui';
import { backend, type Experiment } from '@/data';
import { recommendFor } from '@/data/catalog';
import { measurementLevel, nextStep, type Measurement } from '@/domain/detail';
import { experimentProgress, formatShortDate } from '@/domain/experiment';
import { detailRows } from '@/domain/receipt';
import { combineSpots, placeLine, shotSpots, SPOT_NAME, spotSummary, spotTrend } from '@/domain/spots';
import { displayDegrees, isSevere, SCORE_MAX, SCORE_MIN, type DisplayKey } from '@/domain/symptoms';
import { palette, soft, space } from '@/theme/tokens';

import { SpotMap } from './SpotMap';

const STEP = {
  habit: { title: '저녁에 감고 바로 말리기', go: () => router.push({ pathname: '/experiments/new', params: { type: 'habit' } }) },
  ingredient: { title: '맞는 성분의 샴푸로 바꾸기', go: () => router.push({ pathname: '/experiments/new', params: { type: 'shampoo' } }) },
  pharmacy: { title: '약국에서 물어보기', go: () => router.push('/step/pharmacy') },
  clinic: { title: '피부과에서 확인하기', go: () => router.push('/step/clinic') },
} as const;
/** 흐름 그래프에 그리는 기록 수 */
const TREND = 5;

/** 부모는 `key={measurements[index]?.id}`로 넘겨 측정이 바뀌면 새로 그리게 한다 */
type Props = {
  /** 최근 순 */
  measurements: Measurement[];
  index: number;
  onIndex: (i: number) => void;
  experiments: Experiment[];
  /** 지운 뒤 목록을 다시 읽게 */
  onDeleted: () => void;
  /** 기록에서 열었으면 닫기 (상세 탭에는 없다) */
  onClose?: () => void;
};

/**
 * 상세 (Figma 27번을 줄인 것, 12/4). 영수증 '자세히 보기' 다음, 상세 탭, 지난 기록에서 같은 화면.
 * 사진(지난번/이번) → 달라진 것 한 줄 → 육각형(클수록 좋음)과 고른 증상의 흐름 → 지금 해볼 것 하나.
 * 정밀 촬영(두 곳 이상)은 '전체'부터: 사진 대신 위에서 본 머리에 자리별 상태, 어디가 어떤지 한 줄, 종합 육각형(domain/spots).
 */
export function DetailView({ measurements, index, onIndex, experiments, onDeleted, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const width = Math.min(useWindowDimensions().width, 440);
  const m = measurements[index];
  const shot = m ? shotSpots(m.spots) : [];
  const [place, setPlace] = useState<SpotKey | 'all'>(shot.length > 1 ? 'all' : shot[0] ?? 'crown');
  const [old, setOld] = useState(false);
  const [picked, setPicked] = useState<DisplayKey | null>(null);
  const [menu, setMenu] = useState<'closed' | 'open' | 'sure'>('closed');
  const [busy, setBusy] = useState(false);
  const [hop, setHop] = useState(0);
  if (!m) return null;

  const all = place === 'all';
  const keys = all ? shot : [place];
  const cur = m.spots[all ? shot[0] : place]!;
  // 한 자리는 그 자리를 찍은 지난 기록과, 전체는 바로 앞 촬영이 같은 자리를 다 찍었을 때만 비교한다 (domain/spots)
  const older = measurements.slice(index + 1);
  const prevM = (all ? older.slice(0, 1) : older).find((x) => keys.every((k) => x.spots[k])) ?? null;
  const prev = all ? null : prevM?.spots[place] ?? null;
  const type = combineSpots(m.spots)?.scalp_type ?? 'normal';
  const deg = displayDegrees(combineSpots(m.spots, keys));
  const rows = detailRows(prevM ? displayDegrees(combineSpots(prevM.spots, keys)) : null, deg);
  const main = rows[0];
  const sel = Math.max(0, rows.findIndex((r) => r.key === picked));
  const changed = Boolean(main && main.change !== 'same');
  const trend = rows[sel] ? spotTrend(measurements.slice(index), keys, rows[sel].key, TREND) : [];
  const pick = (k: SpotKey | 'all') => { setPlace(k); setPicked(null); setOld(false); };

  const running = experiments.find((e) => e.status === 'running') ?? null;
  const step = nextStep(measurementLevel(m), experiments, recommendFor(type).startStep);

  async function remove() {
    if (menu !== 'sure') { setMenu('sure'); return; }
    setBusy(true);
    try {
      for (const id of [...Object.values(m.spots).map((o) => o!.id), ...m.rest]) await backend.deleteObservation(id);
      backend.track('record_delete');
      onDeleted();
    } catch {
      setMenu('open');
    } finally {
      setBusy(false);
    }
  }

  const photoW = width - 32;
  const hair = HAIR_OF[type];
  const first = index >= measurements.length - 1;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: soft.page }} showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: space.xl + (onClose ? insets.bottom : 0) }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: insets.top + 330 }}><Gradient colors={['#DCD3FC', soft.page]} /></View>
      <View style={s.page}>
        <View style={s.top}>
          {onClose && <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="닫기" style={s.close}><Icon name="close" /></Pressable>}
          <Pressable disabled={first} onPress={() => onIndex(index + 1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="이전 기록" style={first && s.off}><Icon name="chevron-left" size={20} /></Pressable>
          <Text variant="headline" style={{ fontSize: 18 }}>{formatShortDate(new Date(m.at))}</Text>
          <Pressable disabled={index <= 0} onPress={() => onIndex(index - 1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="다음 기록" style={index <= 0 && s.off}><Icon name="chevron-right" size={20} /></Pressable>
          <Pressable onPress={() => setMenu(menu === 'closed' ? 'open' : 'closed')} hitSlop={12} accessibilityRole="button" accessibilityLabel="더 보기" style={s.more}>
            <Svg width={20} height={6} viewBox="0 0 20 6">{[3, 10, 17].map((x) => <Circle key={x} cx={x} cy={3} r={2} fill={palette.ink} />)}</Svg>
          </Pressable>
        </View>
        {menu !== 'closed' && (
          <Pressable onPress={remove} disabled={busy} accessibilityRole="button" style={s.menu}>
            <Text variant="bodyStrong" color={menu === 'sure' ? palette.rose : palette.ink}>{menu === 'sure' ? '한 번 더 누르면 지워져요' : '이 기록 지우기'}</Text>
          </Pressable>
        )}

        {shot.length > 1 && (
          <View style={s.spots}>
            {(['all', ...shot] as const).map((k) => (
              <Pressable key={k} onPress={() => pick(k)} hitSlop={{ top: 6, bottom: 6 }} accessibilityRole="button" accessibilityState={{ selected: k === place }} style={[s.spot, k === place && { backgroundColor: palette.ink }]}>
                <Text variant="label" color={k === place ? '#FFFFFF' : palette.ink} style={{ fontWeight: k === place ? '700' : '500' }} numberOfLines={1}>{k === 'all' ? '전체' : SPOT_NAME[k]}</Text>
              </Pressable>
            ))}
          </View>
        )}

        <Pressable onPress={() => setHop((x) => x + 1)} accessibilityLabel="두플갱어" style={s.doppel}>
          <Doppel width={112} expr={!changed ? 'calm' : main.change === 'improved' ? 'joy' : 'worry'} hair={isSevere(deg.oil) ? 'droop' : hair.style} colors={hair.colors}
            hop={hop} snow={type === 'dandruff'} blush={type === 'sensitive' || type === 'seborrheic'} shadow={0} />
        </Pressable>
        <View style={[s.photo, { width: photoW }]}>
          {all ? <View style={{ padding: 8 }}><SpotMap spots={spotSummary(m.spots)} width={photoW - 16} onPick={pick} /></View> : <SpotPhoto key={old && prev ? prev.id : cur.id} path={old && prev ? prev.image_path : cur.image_path} width={photoW} />}
          {prev && (
            <View style={s.toggle}>
              {([['지난번', prev, true], ['이번', cur, false]] as const).map(([label, o, isOld]) => (
                <Pressable key={label} onPress={() => setOld(isOld)} accessibilityRole="button" accessibilityState={{ selected: old === isOld }} style={[s.side, old === isOld && s.sideOn]}>
                  <Text variant="label" style={{ fontWeight: old === isOld ? '700' : '500' }}>{`${label} ${formatShortDate(new Date(o.created_at))}`}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        {main && (
          <View style={s.words}>
            <Text accessibilityRole="header" style={s.line}>{all ? placeLine(m.spots) : main.line}</Text>
            {changed && !all && (
              <View style={s.change} accessible accessibilityLabel={`${main.before}점에서 ${main.now}점`}>
                <Text style={s.before}>{main.before}</Text>
                <Svg width={18} height={12} viewBox="0 0 18 12"><Path d="M1 6 H16 M11 1 L16 6 L11 11" stroke={palette.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>
                <Text style={s.now}>{`${main.now}점`}</Text>
              </View>
            )}
          </View>
        )}

        {rows.length >= 3 && (
          <View style={s.card}>
            {all && <Text variant="headline" style={s.total}>{`${placesWord(shot.length)} 종합`}</Text>}
            <View style={s.hex}>
              <View style={{ position: 'absolute', left: HEX / -2 + 150, top: HEX / -2 + 144 }} pointerEvents="none">
                <Shape rows={rows} values={rows.map((r) => r.now)} on={sel} told={() => true} compare={Boolean(prevM)} size={HEX} />
              </View>
              {rows.map((r, i) => {
                const p = hexPoint(i, rows.length, (HEX_R + 35) * K);
                return (
                  <Pressable key={r.key} onPress={() => setPicked(r.key)} hitSlop={6} accessibilityRole="button" accessibilityState={{ selected: i === sel }}
                    accessibilityLabel={`${r.label} ${r.now}점, ${r.grade}${r.delta ? `, 지난번보다 ${r.delta}` : ''}`} style={[s.label, { left: 150 + p.x - 46, top: 144 + p.y - 22 }]}>
                    <Text variant="label" style={{ fontSize: 14.5, fontWeight: i === sel ? '800' : '600' }}>{r.label}</Text>
                    <Text variant="label" style={{ fontWeight: '500' }}>
                      {`${r.now}점`}
                      {r.delta && <Text variant="label" color={r.change === 'improved' ? TONE_TEXT.better : TONE_TEXT.worse} style={{ fontWeight: '800' }}>{` ${r.delta}`}</Text>}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {trend.length >= 2 && (
              <View style={s.trend}>
                <View style={s.trendHead}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: COLOR_OF[rows[sel].key] }} />
                  <Text variant="headline" style={{ flex: 1 }}>{rows[sel].label}</Text>
                  <Text variant="label">{rows[sel].grade}</Text>
                </View>
                <Trend points={trend} fill={COLOR_OF[rows[sel].key]} width={width - 32 - 44} />
              </View>
            )}
          </View>
        )}

        {index === 0 && <View style={[s.card, s.next]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="label">{step === 'running' && running ? `${experimentProgress(running).day}일째 ${running.change_type === 'habit' ? '하는' : '쓰는'} 중` : '지금 해볼 것'}</Text>
            <Text variant="headline" style={{ fontSize: 18, lineHeight: 26 }}>{step === 'running' && running ? running.product_name || running.title : STEP[step === 'running' ? 'habit' : step].title}</Text>
          </View>
          <Button label={step === 'running' ? '변화 보기' : step === 'habit' || step === 'ingredient' ? '해보기' : '알아보기'}
            onPress={() => (step === 'running' && running ? router.push(`/experiments/${running.id}`) : STEP[step === 'running' ? 'habit' : step].go())} />
        </View>}
        <View style={{ alignItems: 'center', paddingHorizontal: 24, marginTop: 18 }}><MedicalNote /></View>
      </View>
    </ScrollView>
  );
}

const K = 1.04;
const HEX = 216 * K;

function SpotPhoto({ path, width }: { path: string; width: number }) {
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    backend.imageUrl(path).then((u) => { if (alive) setUri(u); }, () => {});
    return () => { alive = false; };
  }, [path]);
  return <PhotoFrame uri={uri} width={width} frame={8} radius={22} shadow={false} />;
}

/** 고른 증상이 그동안 어떻게 바뀌었나: 선 하나, 마지막 점만 증상 색 */
function Trend({ points, fill, width }: { points: { id: string; date: Date; score: number }[]; fill: string; width: number }) {
  const H = 108;
  const lo = Math.max(SCORE_MIN, Math.min(...points.map((p) => p.score)) - 8);
  const hi = Math.min(SCORE_MAX, Math.max(...points.map((p) => p.score)) + 4);
  const x = (i: number) => 22 + ((width - 44) * i) / (points.length - 1);
  const y = (v: number) => 28 + 48 * (1 - (v - lo) / Math.max(1, hi - lo));
  const end = points.length - 1;
  return (
    <View accessible accessibilityLabel={points.map((p) => `${formatShortDate(p.date)} ${p.score}점`).join(', ')}>
      <Svg width={width} height={H} style={Platform.OS === 'web' ? ({ fontFamily: 'system-ui, sans-serif' } as object) : undefined}>
        <Polyline points={points.map((p, i) => `${x(i)},${y(p.score)}`).join(' ')} fill="none" stroke={palette.ink} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => <Circle key={p.id} cx={x(i)} cy={y(p.score)} r={i === end ? 7 : 4} fill={i === end ? fill : palette.ink} stroke={i === end ? '#FFFFFF' : 'none'} strokeWidth={2} />)}
        {points.map((p, i) => <SvgText key={`s${p.id}`} x={x(i)} y={y(p.score) - 13} fontSize={13} fontWeight={i === end ? '800' : '500'} fill={palette.ink} textAnchor="middle">{String(p.score)}</SvgText>)}
        {points.map((p, i) => <SvgText key={`d${p.id}`} x={x(i)} y={H - 6} fontSize={12.5} fontWeight={i === end ? '700' : '500'} fill={palette.ink} textAnchor="middle">{`${p.date.getMonth() + 1}/${p.date.getDate()}`}</SvgText>)}
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  page: { width: '100%', maxWidth: 440, alignSelf: 'center' },
  top: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  close: { position: 'absolute', left: 18 },
  more: { position: 'absolute', right: 22 },
  off: { opacity: 0.22 },
  menu: { position: 'absolute', right: 16, top: 48, zIndex: 2, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 18, backgroundColor: '#FFFFFF', boxShadow: soft.shadow },
  spots: { flexDirection: 'row', justifyContent: 'center', gap: 3, marginTop: 4, marginBottom: 10 },
  total: { paddingHorizontal: 22, paddingTop: 20 },
  spot: { height: 34, paddingHorizontal: 9, borderRadius: 17, justifyContent: 'center', backgroundColor: '#FFFFFF' },
  doppel: { alignSelf: 'flex-end', marginRight: 40, marginTop: 26, marginBottom: -12 },
  photo: { alignSelf: 'center', borderRadius: 30, backgroundColor: '#FFFFFF', boxShadow: soft.deepShadow },
  toggle: { flexDirection: 'row', margin: 8, marginTop: 0, padding: 3, borderRadius: 20, backgroundColor: '#F1EFF5' },
  side: { flex: 1, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  sideOn: { backgroundColor: '#FFFFFF', boxShadow: '0px 1px 4px rgba(43,32,80,0.14)' },
  words: { paddingHorizontal: 24, marginTop: 24, gap: 2 },
  line: { fontSize: 22, lineHeight: 31, fontWeight: '700', letterSpacing: -0.8, color: palette.ink },
  change: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  before: { fontSize: 17, lineHeight: 28, fontWeight: '500', color: palette.ink },
  now: { fontSize: 20, lineHeight: 28, fontWeight: '700', letterSpacing: -0.5, color: palette.ink },
  card: { marginHorizontal: 16, marginTop: 18, borderRadius: 30, backgroundColor: '#FFFFFF', boxShadow: soft.shadow },
  hex: { width: 300, height: 288, alignSelf: 'center', marginTop: 10, marginBottom: 14 },
  label: { position: 'absolute', width: 92, height: 44, alignItems: 'center', justifyContent: 'center' },
  trend: { marginHorizontal: 22, marginTop: 4, paddingTop: 18, paddingBottom: 14, borderTopWidth: 1, borderTopColor: soft.hair },
  trendHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  next: { padding: 22, gap: 16 },
});
