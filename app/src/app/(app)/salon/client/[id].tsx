import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { openCapture } from '@/capture/openCapture';
import { Character } from '@/components/Art';
import { ScalpThumb } from '@/components/ScalpImage';
import { Button, NavBar, Screen, Text } from '@/components/ui';
import { backend, type SalonClientDetail } from '@/data';
import { daysAgo, formatPhone } from '@/domain/salonSend';
import { degreeLevel, TYPE_NAME } from '@/domain/scalpDegree';
import { LEVEL_SHORT } from '@/domain/sharedReport';
import { focusOf, SYMPTOM, symptomDegrees } from '@/domain/symptoms';
import { setPendingClient } from '@/state/salonVisit';
import { color, palette, radius, space } from '@/theme/tokens';

const md = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
};

/** 미용실 모드 S1: 손님 한 명 (Figma 18번 S1). 지난번 내가 남긴 말, 두피 변화 사진, 오늘 두피 찍기 */
export default function SalonClientScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [d, setD] = useState<SalonClientDetail | null | undefined>(undefined);
  const today = useMemo(() => new Date(), []);

  useFocusEffect(useCallback(() => {
    let alive = true;
    if (id) backend.getSalonClient(id).then((r) => alive && setD(r), () => alive && setD(null));
    return () => {
      alive = false;
    };
  }, [id]));

  if (d === undefined) return <Screen header={<NavBar onLeading={() => router.back()} />}><Text color={color.text.secondary}>불러오는 중…</Text></Screen>;
  if (d === null) return <Screen header={<NavBar onLeading={() => router.back()} />}><Text>손님 정보를 찾지 못했어요.</Text></Screen>;

  const { client, observations, shares } = d;
  const last = observations[observations.length - 1] ?? null;
  const type = last?.result?.scalp_type ?? 'normal';
  const lastNote = shares.find((sh) => sh.designer_note) ?? null;
  const recent = observations.slice(-3);
  const focus = focusOf(type)[0];
  const lv = (o: (typeof observations)[number]) => degreeLevel(symptomDegrees(o.result)[focus] ?? 0);
  const trend = recent.length > 1 ? `${SYMPTOM[focus].label} ${LEVEL_SHORT[lv(recent[0])]} → ${LEVEL_SHORT[lv(recent[recent.length - 1])]}` : null;

  function shoot() {
    setPendingClient({ id: client.id, phone: client.phone, name: client.name });
    openCapture();
  }

  return (
    <Screen header={<NavBar onLeading={() => router.back()} />} footer={<Button label="오늘 두피 찍기" onPress={shoot} />}>
      <View style={s.card}>
        <Character type={type} size={64} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="title2">{client.name ? `${client.name} 님` : formatPhone(client.phone)}</Text>
          <Text variant="caption">{[last ? `${TYPE_NAME[type]} 두피` : null, `방문 ${observations.length}번`].filter(Boolean).join(' · ')}</Text>
          {last && <Text variant="caption">{`지난 방문 ${md(last.created_at)} (${daysAgo(last.created_at, today)})`}</Text>}
          {client.name && <Text variant="caption" color={color.text.secondary}>{formatPhone(client.phone)}</Text>}
        </View>
      </View>

      <View style={[s.box, { backgroundColor: color.bg.subtle }]}>
        <View style={s.headRow}>
          <Text variant="label" style={{ fontWeight: '700' }}>지난번 내가 남긴 말</Text>
          {lastNote && <Text variant="caption" color={color.text.secondary}>{md(lastNote.created_at)}</Text>}
        </View>
        <Text>{lastNote?.designer_note ?? '아직 남긴 말이 없어요.'}</Text>
      </View>

      {recent.length > 0 && (
        <View style={{ gap: space.sm }}>
          <View style={s.headRow}>
            <Text variant="headline">두피 변화</Text>
            {trend && <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }}>{trend}</Text>}
          </View>
          <View style={s.photos}>
            {recent.map((o) => (
              <Pressable key={o.id} onPress={() => router.push(`/report/${o.id}`)} accessibilityRole="button" style={{ flex: 1, gap: 4 }}>
                <ScalpThumb imagePath={o.image_path} size={100} />
                <Text variant="caption" style={{ fontWeight: '600' }}>{md(o.created_at)}</Text>
                <Text variant="micro">{`${SYMPTOM[focus].label} ${LEVEL_SHORT[lv(o)]}`}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {shares.length > 0 && (
        <Text variant="caption" color={color.text.secondary}>
          {`보낸 리포트 ${shares.length}개 · 손님이 연 횟수 ${shares.reduce((n, sh) => n + sh.open_count, 0)}번`}
        </Text>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, padding: space.md, backgroundColor: palette.lavender },
  box: { borderRadius: radius.md, padding: space.md, gap: space.xs },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  photos: { flexDirection: 'row', gap: space.xs },
});
