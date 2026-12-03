import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Doppel } from '@/components/Doppel';
import { HAIR_OF } from '@/components/doppel/shapes';
import { ChangeProp } from '@/components/home/ChangeProp';
import { Icon } from '@/components/Icon';
import { GUTTER, PickList, Room, Stage, Title, TopBar } from '@/components/onboarding/kit';
import { Button, Text } from '@/components/ui';
import { backend, type ChangeType, type Experiment } from '@/data';
import { allProducts, useCatalogVersion } from '@/data/catalog';
import { CHANGE_TYPE_PLACEHOLDER, OPEN_END, toLocalDateString } from '@/domain/experiment';
import type { ScalpType } from '@/domain/scalpType';
import { color, palette, soft, space, type } from '@/theme/tokens';

const TYPES: { key: ChangeType; label: string }[] = [
  { key: 'shampoo', label: '샴푸' },
  { key: 'add_product', label: '다른 제품' },
  { key: 'habit', label: '습관' },
  { key: 'custom', label: '기타' },
];
// 습관을 고르면 자주 바꾸는 두 가지를 먼저 보여 준다
const HABITS = [
  { key: '저녁에 감기', label: '저녁에 감기', sub: '하루 동안 쌓인 기름과 먼지를 씻고 자요' },
  { key: '두피까지 바로 말리기', label: '두피까지 바로 말리기', sub: '찬바람으로 뿌리부터 말려요' },
];
const FOUND = 5;
const compact = (v: string) => v.replace(/\s+/g, '').toLowerCase();

/**
 * 바꾼 것 알려주기 (11/29: '실험'이 아니라 지금 쓰는 제품·습관을 표시만 한다. 12/4: 두플갱어 화면으로).
 * 기간·촬영 요일을 정하지 않는다. 쓰는 중인 게 있으면 그건 오늘까지로 정리하고 새 것으로 바꾼다.
 */
export default function NewExperiment() {
  // 단계 카드에서 들어오면 종류를 미리 골라 둔다 (?type=habit|shampoo)
  const params = useLocalSearchParams<{ type?: string; title?: string }>();
  const [changeType, setChangeType] = useState<ChangeType>(TYPES.find((t) => t.key === params.type)?.key ?? 'shampoo');
  // 첫 체험 궁합 화면에서 오면 지금 쓰는 샴푸 이름을 미리 채운다 (?title=)
  const [title, setTitle] = useState(params.title ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState<Experiment | null>(null);
  // undefined = 읽는 중, null = 아직 안 찍음(하얀 두플갱어)
  const [scalp, setScalp] = useState<ScalpType | null | undefined>(undefined);
  const [hop, setHop] = useState(0);
  useCatalogVersion();

  useEffect(() => {
    backend.listExperiments().then((list) => setRunning(list.find((e) => e.status === 'running') ?? null)).catch(() => {});
    backend.listObservations(10)
      .then((list) => { const o = list.find((x) => x.status === 'done' && x.result); setScalp(o ? (o.result?.scalp_type ?? 'normal') : null); })
      .catch(() => setScalp(null));
  }, []);

  const today = toLocalDateString(new Date());
  const typed = title.trim();
  const query = compact(title);
  const hits = changeType === 'shampoo' && query ? allProducts().filter((p) => compact(`${p.brand}${p.name}`).includes(query)) : [];
  const found = hits.some((p) => p.name === typed) ? [] : hits.slice(0, FOUND);

  function pickType(t: ChangeType) {
    if (t === changeType) return;
    setChangeType(t);
    setTitle('');
    setHop((v) => v + 1);
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      // 쓰는 중인 게 있으면 오늘까지로 정리하고 새 것으로 바꾼다
      if (running) await backend.setExperimentStatus(running.id, 'finished', today);
      const exp = await backend.createExperiment({
        title: typed,
        change_type: changeType,
        product_name: changeType === 'shampoo' || changeType === 'add_product' ? typed : null,
        start_at: today,
        end_at: OPEN_END,
        schedule_days: [],
      });
      backend.track('experiment_start', { type: changeType, switched: Boolean(running) });
      // 기준 사진을 따로 찍지 않는다: 시작 전 일주일 안 기록이나 기간 첫 기록이 기준 (ADR 0011)
      router.replace(`/experiments/${exp.id}`);
    } catch {
      setError('만들지 못했어요. 다시 시도해 주세요.');
      setBusy(false);
    }
  }

  const hair = scalp ? HAIR_OF[scalp] : null;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: soft.page }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stage top={<TopBar />} footer={
        <>
          {error && <Text variant="label" color={color.text.danger} style={s.note}>{error}</Text>}
          {!error && running && typed.length > 0 && <Text variant="label" style={s.note}>{`'${running.product_name || running.title}' 기록은
오늘까지로 정리돼요`}</Text>}
          <Button label="기록 시작하기" onPress={submit} disabled={!typed} loading={busy} />
        </>
      }>
        <Title sub="찍을 때마다 바꾸기 전과 비교해 드려요.">무엇을 바꿨나요?</Title>
        <View style={s.types}>
          {TYPES.map((t) => {
            const on = t.key === changeType;
            return (
              <Pressable key={t.key} onPress={() => pickType(t.key)} accessibilityRole="button" accessibilityState={{ selected: on }} style={[s.type, on && { backgroundColor: palette.ink }]}>
                <Text variant="label" color={on ? '#FFFFFF' : palette.ink} style={{ fontWeight: on ? '700' : '500' }}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
        {/* 샴푸를 찾는 동안은 접어서 키보드 위로 목록이 보이게 */}
        {found.length === 0 && (
          <View style={s.room}>
            <Room height={196} floor={56} radius={30} char={scalp !== undefined && (
              <View style={s.pair}>
                <Doppel width={142} blank={!scalp} expr="hello" hair={hair?.style ?? null} colors={hair?.colors} hop={hop} shadow={0.3} />
                <View style={{ width: 84, alignItems: 'center' }}><ChangeProp type={changeType} height={changeType === 'habit' ? 92 : 108} /></View>
              </View>
            )} />
          </View>
        )}
        <View style={s.search}>
          <TextInput style={s.input} value={title} onChangeText={setTitle} maxLength={40} placeholder={CHANGE_TYPE_PLACEHOLDER[changeType]}
            placeholderTextColor={color.text.tertiary} accessibilityLabel="바꾼 것 이름" returnKeyType="done" selectionColor={soft.violet} />
          {title.length > 0 && <Pressable onPress={() => setTitle('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="지우기"><Icon name="close" size={18} color={soft.sub} /></Pressable>}
        </View>
        {found.length > 0 && (
          <View style={s.list}>
            {found.map((p, i) => (
              <Pressable key={p.name} onPress={() => { setTitle(p.name); setHop((v) => v + 1); }} accessibilityRole="button" style={[s.row, i > 0 && s.line]}>
                <Text variant="caption" color={soft.sub}>{p.brand}</Text>
                <Text variant="bodyStrong" style={{ fontSize: 16 }} numberOfLines={2}>{p.name.replace(p.brand, '').trim() || p.name}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {changeType === 'habit' && (
          <View style={{ marginTop: space.md }}>
            <PickList rows={HABITS} value={typed} onChange={(v) => { setTitle(v); setHop((n) => n + 1); }} />
          </View>
        )}
      </Stage>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  types: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingHorizontal: GUTTER, paddingBottom: space.md },
  type: { height: 40, borderRadius: 20, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: '#E9E6F0' },
  room: { marginHorizontal: GUTTER, marginBottom: 16, borderRadius: 30, boxShadow: soft.deepShadow },
  pair: { flexDirection: 'row', alignItems: 'flex-end', gap: 14 },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 56, marginTop: 4, marginHorizontal: GUTTER, borderRadius: 28, paddingHorizontal: 22, backgroundColor: '#FFFFFF', boxShadow: soft.shadow },
  input: { ...type.body, lineHeight: undefined, flex: 1, height: 54, color: color.text.primary, outlineWidth: 0, outlineStyle: 'solid' },
  list: { marginTop: space.md, marginHorizontal: GUTTER, backgroundColor: '#FFFFFF', borderRadius: 28, paddingHorizontal: 22, boxShadow: soft.shadow },
  row: { paddingVertical: 14, gap: 2 },
  line: { borderTopWidth: 1, borderTopColor: soft.hair },
  note: { textAlign: 'center', paddingBottom: 8 },
});
