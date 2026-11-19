import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Image, PanResponder, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { Chip, NavBar, Screen, Text } from '@/components/ui';
import { backend, type Observation } from '@/data';
import { formatShortDate } from '@/domain/experiment';
import { changeWord, SYMPTOMS, symptomDegrees } from '@/domain/symptoms';
import { color, palette, radius, space } from '@/theme/tokens';

/** Figma V1: 두 장을 겹쳐 놓고 손잡이를 밀어 같은 자리를 비교한다 */
export default function Compare() {
  const params = useLocalSearchParams<{ a?: string; b?: string; experimentId?: string }>();
  const [list, setList] = useState<Observation[]>([]);
  const [a, setA] = useState<string | undefined>(params.a);
  const [b, setB] = useState<string | undefined>(params.b);
  const [urls, setUrls] = useState<Record<string, string | null>>({});
  const [w, setW] = useState(0);
  const [split, setSplit] = useState(0.5);

  useEffect(() => {
    const load = params.experimentId
      ? backend.getExperimentDetail(params.experimentId).then((d) => d?.observations ?? [])
      : backend.listObservations(60).then((l) => [...l].reverse());
    load.then((l) => {
      const done = l.filter((o) => o.status === 'done');
      setList(done);
      setA((x) => x ?? done[0]?.id);
      setB((x) => x ?? done[done.length - 1]?.id);
    }).catch(() => {});
  }, [params.experimentId]);

  useEffect(() => {
    for (const o of list) {
      if (urls[o.id] !== undefined || (o.id !== a && o.id !== b)) continue;
      backend.imageUrl(o.image_path).then((u) => setUrls((m) => ({ ...m, [o.id]: u })));
    }
  }, [list, a, b, urls]);

  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderMove: (e) => w > 0 && setSplit(Math.min(0.97, Math.max(0.03, e.nativeEvent.locationX / w))),
    onPanResponderGrant: (e) => w > 0 && setSplit(Math.min(0.97, Math.max(0.03, e.nativeEvent.locationX / w))),
  }), [w]);

  const oa = list.find((o) => o.id === a);
  const ob = list.find((o) => o.id === b);
  const label = (o?: Observation) => (o ? formatShortDate(new Date(o.created_at)) : '');
  const da = symptomDegrees(oa?.result);
  const db = symptomDegrees(ob?.result);

  return (
    <Screen header={<NavBar leading="close" onLeading={() => router.back()} />}>
      <Text variant="title1">겹쳐서 비교하기</Text>
      <Text variant="caption" color={color.text.secondary} style={{ marginTop: -space.sm }}>손잡이를 좌우로 밀어 같은 자리를 비교해 보세요</Text>

      <View style={s.box} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} {...pan.panHandlers}>
        {ob && urls[ob.id] ? <Image source={{ uri: urls[ob.id]! }} style={StyleSheet.absoluteFill} /> : null}
        <View style={[StyleSheet.absoluteFill, { width: `${split * 100}%`, overflow: 'hidden' }]}>
          {oa && urls[oa.id] ? <Image source={{ uri: urls[oa.id]! }} style={{ width: w, height: '100%' }} /> : null}
        </View>
        <View style={[s.line, { left: split * w - 1.5 }]} />
        <View style={[s.knob, { left: split * w - 20 }]}><Text variant="label" style={{ fontWeight: '700' }}>‹ ›</Text></View>
        <View style={[s.tag, { left: 10 }]}><Text variant="micro" color="#fff" style={{ fontWeight: '700' }}>{label(oa)}</Text></View>
        <View style={[s.tag, { right: 10 }]}><Text variant="micro" color="#fff" style={{ fontWeight: '700' }}>{label(ob)}</Text></View>
      </View>

      <Text variant="headline">왼쪽 사진</Text>
      <Picker list={list} value={a} onChange={setA} />
      <Text variant="headline">오른쪽 사진</Text>
      <Picker list={list} value={b} onChange={setB} />

      {oa?.result && ob?.result && (
        <View style={s.diff}>
          {SYMPTOMS.map((sy) => {
            const x = da[sy.key];
            const y = db[sy.key];
            if (x == null || y == null) return null;
            const ch = changeWord(x, y);
            return (
              <View key={sy.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: sy.color }} />
                <Text variant="label" style={{ width: 56, fontWeight: '600' }}>{sy.label}</Text>
                <Text variant="label" color={ch.tone === 'same' ? color.text.tertiary : ch.tone === 'better' ? palette.violet : palette.rose}>{ch.word}</Text>
              </View>
            );
          })}
          <Text variant="micro" color={color.text.tertiary}>감은 시간이 다르면 기름기·각질 비교는 참고만 해 주세요.</Text>
        </View>
      )}
    </Screen>
  );
}

function Picker({ list, value, onChange }: { list: Observation[]; value?: string; onChange: (id: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ paddingHorizontal: space.lg, gap: 6 }}>
      {list.map((o) => <Chip key={o.id} label={formatShortDate(new Date(o.created_at))} selected={o.id === value} onPress={() => onChange(o.id)} />)}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  box: { width: '100%', aspectRatio: 1, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: color.bg.muted },
  line: { position: 'absolute', top: 0, bottom: 0, width: 3, backgroundColor: '#FFFFFF' },
  knob: { position: 'absolute', top: '50%', marginTop: -20, width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  tag: { position: 'absolute', top: 10, backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  diff: { backgroundColor: palette.lavender, borderRadius: radius.lg, padding: space.md, gap: 8 },
});
