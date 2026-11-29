import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { openCapture } from '@/capture/openCapture';
import { Icon } from '@/components/Icon';
import { Button, NavBar, Screen, Text } from '@/components/ui';
import { backend, type SalonClientRow } from '@/data';
import { daysAgo, formatPhone, isValidPhone, matchesClient, normalizePhone } from '@/domain/salonSend';
import { useSession } from '@/state/session';
import { setPendingClient } from '@/state/salonVisit';
import { color, palette, radius, space, type } from '@/theme/tokens';

/** 미용실 모드 S1: 손님 찾기 (Figma 18번 S1). 번호나 이름으로 찾고, 없으면 새 손님으로 바로 찍는다 */
export default function SalonHome() {
  const { profile } = useSession();
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<SalonClientRow[] | null>(null);
  const [error, setError] = useState(false);
  const today = useMemo(() => new Date(), []);

  useFocusEffect(useCallback(() => {
    let alive = true;
    backend.listSalonClients().then((r) => alive && setRows(r), () => alive && setError(true));
    return () => {
      alive = false;
    };
  }, []));

  const found = (rows ?? []).filter((c) => matchesClient(c, q));
  const digits = normalizePhone(q);
  const newPhone = isValidPhone(digits) && !found.some((c) => c.phone === digits) ? digits : null;
  const header = [profile?.salon_name, profile?.designer_name && `${profile.designer_name} 디자이너`].filter(Boolean).join(' · ');

  function shootNew() {
    setPendingClient(newPhone ? { id: null, phone: newPhone, name: null } : null);
    openCapture();
  }

  return (
    <Screen header={<NavBar title="손님" onLeading={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      trailing={<Pressable onPress={() => router.push('/salon/settings')} hitSlop={8} accessibilityRole="button"><Text variant="label" color={palette.violet}>매장 정보</Text></Pressable>} />}
      footer={<Button label={newPhone ? `${formatPhone(newPhone)} 새 손님 찍기` : '새 손님 찍기'} onPress={shootNew} />}>
      {header ? <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }}>{header}</Text> : null}

      <View style={s.search}>
        <Icon name="search" size={20} color={palette.violet} />
        <TextInput style={s.input} value={q} onChangeText={setQ} placeholder="전화번호나 이름" placeholderTextColor={color.text.tertiary}
          accessibilityLabel="손님 찾기" returnKeyType="search" />
      </View>

      {error && <Text color={color.text.danger}>손님 목록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</Text>}
      {rows === null && !error && <Text color={color.text.secondary}>불러오는 중…</Text>}
      {rows !== null && rows.length === 0 && (
        <Text>아직 손님이 없어요. 새 손님을 찍고 리포트를 보내면 여기에 쌓여요.</Text>
      )}
      {rows !== null && rows.length > 0 && found.length === 0 && (
        <Text>{newPhone ? '처음 오신 손님이에요. 아래 버튼으로 바로 찍어요.' : '찾는 손님이 없어요.'}</Text>
      )}

      {found.map((c) => (
        <Pressable key={c.id} onPress={() => router.push(`/salon/client/${c.id}`)} accessibilityRole="button" style={s.row}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="bodyStrong">{c.name ? `${c.name} 님` : formatPhone(c.phone)}</Text>
            <Text variant="caption">
              {[c.name ? formatPhone(c.phone) : null, `방문 ${c.visits}번`, c.last_visit_at ? `지난 방문 ${daysAgo(c.last_visit_at, today)}` : null].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <Icon name="chevron-right" size={18} color={color.text.tertiary} />
        </Pressable>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 50, borderRadius: radius.full, paddingHorizontal: space.md, backgroundColor: color.bg.subtle },
  input: { ...type.body, flex: 1, color: color.text.primary },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.lg, borderWidth: 1, borderColor: color.border.default, padding: space.md },
});
