import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button, NavBar, Screen, Text } from '@/components/ui';
import { backend } from '@/data';
import { useSession } from '@/state/session';
import { color, radius, space, type } from '@/theme/tokens';

/** 미용실 모드 켜기·끄기 (ADR 0014). 매장 이름이 있으면 미용실 모드 */
export default function SalonSettings() {
  const { profile, refreshProfile } = useSession();
  const [salon, setSalon] = useState(profile?.salon_name ?? '');
  const [designer, setDesigner] = useState(profile?.designer_name ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const on = Boolean(profile?.salon_name);

  async function save(next: { salon_name: string | null; designer_name: string | null }) {
    setBusy(true);
    setError(null);
    try {
      await backend.updateProfile(next);
      await refreshProfile();
      if (next.salon_name) router.replace('/salon');
      else router.back();
    } catch {
      setError('저장하지 못했어요. 인터넷 연결을 확인해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen header={<NavBar title="미용실 모드" onLeading={() => router.back()} />}
      footer={
        <>
          {error && <Text variant="caption" color={color.text.danger} style={{ textAlign: 'center' }}>{error}</Text>}
          <Button label={on ? '저장' : '미용실 모드 켜기'} loading={busy} disabled={!salon.trim()}
            onPress={() => save({ salon_name: salon.trim(), designer_name: designer.trim() || null })} />
          {on && <Button variant="ghost" label="미용실 모드 끄기" onPress={() => save({ salon_name: null, designer_name: null })} />}
        </>
      }>
      <Text>손님 두피를 찍고, 손님 번호로 리포트 링크를 보내요. 손님은 앱 없이 링크로 봐요.</Text>
      <View style={{ gap: space.xs }}>
        <Text variant="label">매장 이름</Text>
        <TextInput style={s.input} value={salon} onChangeText={setSalon} maxLength={40} placeholder="예: OO헤어 강남점"
          placeholderTextColor={color.text.tertiary} accessibilityLabel="매장 이름" />
      </View>
      <View style={{ gap: space.xs }}>
        <Text variant="label">디자이너 이름 (선택)</Text>
        <TextInput style={s.input} value={designer} onChangeText={setDesigner} maxLength={20} placeholder="예: 지수"
          placeholderTextColor={color.text.tertiary} accessibilityLabel="디자이너 이름" />
        <Text variant="caption" color={color.text.secondary}>리포트에 ‘지수 디자이너’처럼 나와요.</Text>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  input: { ...type.body, height: 50, borderRadius: radius.md, paddingHorizontal: space.md, backgroundColor: color.bg.subtle, color: color.text.primary },
});
