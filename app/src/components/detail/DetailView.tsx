import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View, type ImageSourcePropType, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { SPOTS, type SpotKey } from '@/capture/spots';
import { Character } from '@/components/Art';
import { StepCards } from '@/components/home/StepCards';
import { Icon } from '@/components/Icon';
import { SymptomRadar } from '@/components/report/SymptomRadar';
import { Text } from '@/components/ui';
import { backend, type Experiment, type Observation } from '@/data';
import { measurementLabel, measurementLevel, SPOT_ORDER, spotLevel, symptomRowsView, type Measurement } from '@/domain/detail';
import { TYPE_NAME } from '@/domain/scalpDegree';
import { symptomDegrees, VERDICT } from '@/domain/symptoms';
import { color, palette, radius, space } from '@/theme/tokens';

const SPOT_ART: Record<SpotKey, ImageSourcePropType> = {
  crown: require('../../../assets/spots/crown.png'),
  front: require('../../../assets/spots/front.png'),
  left: require('../../../assets/spots/left.png'),
  right: require('../../../assets/spots/right.png'),
  back: require('../../../assets/spots/back.png'),
};

const SPOT_NAME = Object.fromEntries(SPOTS.map((s) => [s.key, s.name])) as Record<SpotKey, string>;

/** 단계 칩 색: 관리 필요 이상은 분홍, 아래는 연보라 */
const chipBg = (lv: number) => (lv >= 2 ? palette.pinkSubtle : palette.lavender);
const chipFg = (lv: number) => (lv >= 2 ? palette.rose : palette.violet);

/** 부모는 `key={measurements[index]?.id}`로 넘겨 측정이 바뀌면 새로 그리게 한다 */
type Props = {
  /** 최근 순 */
  measurements: Measurement[];
  index: number;
  onIndex: (i: number) => void;
  experiments: Experiment[];
  /** 지운 뒤 목록을 다시 읽게 */
  onDeleted: () => void;
  /** 탭이면 '상세' 제목, 기록에서 열었으면 닫기 */
  onClose?: () => void;
};

/**
 * 상세 탭 (Figma 19번 D1, 11/29): 측정 하나를 자리별로 (인바디 상세처럼).
 * 날짜 넘기기·지우기 → 유형 → 자리별 분석(그림 5장 + 단계) → 자리별 사진(넘기기) + 오각형 + 증상 줄 → 이렇게 하나씩 해봐요.
 * 지금은 정수리만 저장되므로(capture/spots.ts) 나머지 자리는 '안 찍음'으로 보인다.
 */
export function DetailView({ measurements, index, onIndex, experiments, onDeleted, onClose }: Props) {
  const m = measurements[index];
  const prevM = measurements[index + 1] ?? null;
  const shot = SPOT_ORDER.filter((k) => m?.spots[k]);
  // 다른 측정으로 넘기면 부모가 key를 바꿔 새로 그린다 → 자리 선택·지우기 확인이 처음으로
  const firstShot = shot[0] ?? 'crown';
  const [spot, setSpot] = useState<SpotKey>(firstShot);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!m) return null;
  const cur = m.spots[spot] ?? m.spots[firstShot]!;
  const type = (m.spots.crown ?? cur).result?.scalp_type ?? 'normal';
  const deg = symptomDegrees(cur.result);
  const prevObs = prevM?.spots[spot] ?? null;
  const prevDeg = prevObs ? symptomDegrees(prevObs.result) : null;
  const rows = symptomRowsView(deg, prevDeg);

  async function remove() {
    if (!confirm) return setConfirm(true);
    setBusy(true);
    try {
      for (const o of Object.values(m.spots)) if (o) await backend.deleteObservation(o.id);
      backend.track('record_delete');
      onDeleted();
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }

  return (
    <View style={{ gap: 14 }}>
      {onClose ? (
        <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="닫기" style={{ alignSelf: 'flex-start', marginTop: space.xs }}>
          <Icon name="close" />
        </Pressable>
      ) : (
        <Text variant="title1" style={{ marginTop: space.sm }}>상세</Text>
      )}

      <View style={s.dateRow}>
        <View style={s.datePill}>
          <Pressable disabled={index >= measurements.length - 1} onPress={() => onIndex(index + 1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="이전 측정">
            <Icon name="chevron-left" size={20} color={index >= measurements.length - 1 ? color.text.tertiary : palette.ink} />
          </Pressable>
          <Text variant="bodyStrong">{measurementLabel(m.at)}</Text>
          <Pressable disabled={index <= 0} onPress={() => onIndex(index - 1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="다음 측정">
            <Icon name="chevron-right" size={20} color={index <= 0 ? color.text.tertiary : palette.ink} />
          </Pressable>
        </View>
        <Pressable onPress={remove} disabled={busy} accessibilityRole="button" style={[s.delete, confirm && { backgroundColor: palette.pinkSubtle }]}>
          <Text variant="label" color={confirm ? palette.rose : color.text.secondary}>{confirm ? '한 번 더' : '지우기'}</Text>
        </Pressable>
      </View>
      {confirm && <Text variant="caption" color={palette.rose} style={{ marginTop: -6 }}>한 번 더 누르면 이 측정의 사진과 결과가 지워져요</Text>}

      <View style={s.typeRow}>
        <Character type={type} size={40} />
        <Text variant="headline">{TYPE_NAME[type]}</Text>
        <View style={s.rule} />
      </View>

      {/* 자리별 분석: 두 곳 이상 찍은 측정만 (정수리만이면 섹션 자체를 뺀다, 11/29 피드백) */}
      {shot.length > 1 && (
      <View style={s.card}>
        <Text variant="title2">자리별 분석</Text>
        <View style={s.tiles}>
          {SPOT_ORDER.map((k) => {
            const o = m.spots[k];
            const lv = spotLevel(o);
            const on = k === spot && Boolean(o);
            return (
              <Pressable key={k} disabled={!o} onPress={() => setSpot(k)} style={s.tile} accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: !o }} accessibilityLabel={`${SPOT_NAME[k]} ${lv == null ? '안 찍음' : VERDICT[lv]}`}>
                <View style={[s.art, on ? s.artOn : null, !o && { opacity: 0.4 }]}>
                  <Image source={SPOT_ART[k]} style={s.artImg} />
                </View>
                <Text variant="caption" style={{ fontWeight: on ? '700' : '500' }} color={o ? palette.ink : color.text.tertiary}>{SPOT_NAME[k]}</Text>
                <View style={[s.chip, { backgroundColor: lv == null ? color.bg.subtle : chipBg(lv) }]}>
                  <Text variant="micro" color={lv == null ? color.text.tertiary : chipFg(lv)} style={{ fontWeight: '700' }} numberOfLines={1}>
                    {lv == null ? '안 찍음' : VERDICT[lv]}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text variant="caption" color={color.text.secondary}>자리를 누르면 아래 사진이 바뀌어요</Text>
      </View>
      )}

      {/* 자리별 사진 + 오각형 + 증상 줄 */}
      <View style={s.card}>
        <Text variant="title2">{shot.length > 1 ? '자리별 사진' : `${SPOT_NAME[firstShot]} 사진`}</Text>
        {shot.length > 1 && (
        <View style={s.spotChips}>
          {SPOT_ORDER.map((k) => {
            const has = Boolean(m.spots[k]);
            const on = k === spot && has;
            return (
              <Pressable key={k} disabled={!has} onPress={() => setSpot(k)} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !has }}
                style={[s.spotChip, on && { backgroundColor: palette.ink }]}>
                <Text variant="caption" color={on ? '#FFFFFF' : has ? palette.ink : color.text.tertiary} style={{ fontWeight: '600' }}>{SPOT_NAME[k]}</Text>
              </Pressable>
            );
          })}
        </View>
        )}
        <PhotoPager spots={shot.map((k) => ({ key: k, obs: m.spots[k]! }))} selected={spot} onSelect={setSpot} />

        <SymptomRadar deg={deg} prev={prevDeg ?? undefined} compact />
        <View style={{ gap: 6 }}>
          {rows.map((r) => (
            <View key={r.key} style={s.row}>
              <Text variant="bodyStrong" style={{ width: 52 }}>{r.label}</Text>
              <View style={{ flex: 1 }}>
                {r.change && (
                  <Text variant="caption" color={r.change.tone === 'better' ? palette.violet : palette.rose} style={{ fontWeight: '600', textAlign: 'right' }}>{r.change.word}</Text>
                )}
              </View>
              <View style={[s.verdict, { backgroundColor: r.level >= 2 ? palette.pinkSubtle : color.bg.subtle }]}>
                <Text variant="caption" color={r.level >= 2 ? palette.rose : palette.ink} style={{ fontWeight: '600' }}>{VERDICT[r.level]}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      <StepCards experiments={experiments} scalpType={type} severity={measurementLevel(m)}
        title="이렇게 하나씩 해봐요" sub="4주 해보고 그대로면 다음 단계로 넘어가요" />

      <Text variant="micro" color={color.text.tertiary}>사진으로 살펴본 참고 기록이에요. 의료 진단이 아니에요. 증상이 계속되면 피부과 진료를 받아 주세요.</Text>
    </View>
  );
}

type Scroller = { scrollTo: (o: { x: number; animated?: boolean }) => void };

/** 자리별 사진 넘기기 (가운데 사진 + 다음 사진이 조금 보임). 넘기면 위 자리 선택도 바뀐다 */
function PhotoPager({ spots, selected, onSelect }: { spots: { key: SpotKey; obs: Observation }[]; selected: SpotKey; onSelect: (k: SpotKey) => void }) {
  const [w, setW] = useState(0);
  const ref = useRef<Scroller | null>(null);
  const photoW = spots.length > 1 ? Math.round(w * 0.8) : w;
  const step = photoW + 10;
  const at = Math.max(0, spots.findIndex((sp) => sp.key === selected));

  useEffect(() => {
    if (w) ref.current?.scrollTo({ x: at * step, animated: true });
  }, [at, step, w]);

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.max(0, Math.min(spots.length - 1, Math.round(e.nativeEvent.contentOffset.x / step)));
    if (spots[i] && spots[i].key !== selected) onSelect(spots[i].key);
  };

  return (
    <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ gap: 10 }}>
      {w > 0 && (
        <ScrollView ref={(r) => { ref.current = r as unknown as Scroller | null; }} horizontal showsHorizontalScrollIndicator={false} snapToInterval={step} decelerationRate="fast"
          onMomentumScrollEnd={settle} onScrollEndDrag={settle} contentContainerStyle={{ gap: 10 }}>
          {spots.map((sp, i) => (
            <View key={sp.key} style={[s.photo, { width: photoW }]}>
              <SpotPhoto path={sp.obs.image_path} label={`${SPOT_NAME[sp.key]} 두피 사진`} />
              <View style={s.photoBadge}>
                <Text variant="micro" color="#FFFFFF" style={{ fontWeight: '700' }}>{`${SPOT_NAME[sp.key]} · ${i + 1}/${spots.length}`}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
      {spots.length > 1 && (
        <View style={s.dots}>
          {spots.map((sp, i) => <View key={sp.key} style={[s.dot, i === at && s.dotOn]} />)}
        </View>
      )}
    </View>
  );
}

function SpotPhoto({ path, label }: { path: string; label: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    backend.imageUrl(path).then((u) => alive && setSrc(u)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [path]);
  return src ? <Image source={{ uri: src }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityLabel={label} /> : null;
}

const s = StyleSheet.create({
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  datePill: { flex: 1, height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, borderRadius: radius.full, backgroundColor: '#FFFFFF' },
  delete: { height: 32, paddingHorizontal: 12, borderRadius: radius.full, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rule: { flex: 1, height: 1, backgroundColor: color.border.default },
  card: { backgroundColor: '#FFFFFF', borderRadius: radius.lg, padding: space.md, gap: 12 },
  tiles: { flexDirection: 'row', gap: 6 },
  tile: { flex: 1, alignItems: 'center', gap: 4 },
  art: { width: 56, height: 56, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: '#EAE8EE' },
  artOn: { borderWidth: 2.5, borderColor: palette.ink },
  artImg: { width: '100%', height: '100%' },
  chip: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.full, maxWidth: '100%' },
  spotChips: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  spotChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, backgroundColor: color.bg.subtle },
  photo: { height: 200, borderRadius: radius.md, overflow: 'hidden', backgroundColor: color.bg.muted },
  photoBadge: { position: 'absolute', left: 10, top: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, backgroundColor: 'rgba(23,21,28,0.7)' },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.border.default },
  dotOn: { width: 16, backgroundColor: palette.violet },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  verdict: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
});
