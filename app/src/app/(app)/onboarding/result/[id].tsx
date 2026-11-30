import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FriendCharacter, tuftsOf } from '@/components/FriendCharacter';
import { SymptomCard } from '@/components/home/SymptomCard';
import { Icon } from '@/components/Icon';
import { StepDots } from '@/components/onboarding/StepDots';
import { Button, Text } from '@/components/ui';
import { backend, type Observation } from '@/data';
import { typeReveal } from '@/domain/firstTrial';
import { symptomDegrees } from '@/domain/symptoms';
import { color, palette, radius, space } from '@/theme/tokens';

/**
 * 첫 체험 1단계 W1: 첫 촬영 결과 = 내 두피 유형 공개 (Figma 16번 첫 체험 v3).
 * 결과를 먼저 보여 주고, 다음 화면에서 이 유형에서 흔한 고민을 묻는다.
 */
export default function FirstResult() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [obs, setObs] = useState<Observation | null>(null);

  useEffect(() => {
    if (id) backend.getObservation(id).then(setObs).catch(() => {});
  }, [id]);

  useFocusEffect(useCallback(() => {
    setStatusBarStyle('light');
    return () => setStatusBarStyle('dark');
  }, []));

  const r = obs?.result;
  const type = r?.scalp_type ?? 'normal';
  const deg = symptomDegrees(r);
  const reveal = typeReveal(type, deg);
  const close = () => router.replace('/');

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: space.xl }}>
        <View style={s.hero}>
          <SafeAreaView edges={['top']}>
            <View style={s.top}>
              <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel="닫기" style={s.back}>
                <Icon name="close" color="#FFFFFF" />
              </Pressable>
              <StepDots step={1} onColor />
            </View>
          </SafeAreaView>
          {r ? (
            <View style={s.heroBody}>
              <View style={s.chip}>
                <Text variant="caption" color="#FFFFFF" style={{ fontWeight: '700' }}>두피 친구가 생겼어요</Text>
              </View>
              <Text style={s.title}>{reveal.title}</Text>
              <Text variant="body" color="rgba(255,255,255,0.85)" style={s.body}>{reveal.body}</Text>
              <Text variant="body" color="#FFFFFF" style={[s.body, { fontWeight: '700' }]}>앞으로 이 친구와 함께 기록해요.</Text>
            </View>
          ) : (
            <View style={s.heroBody}><Text color="#FFFFFF">불러오는 중…</Text></View>
          )}
          <View style={s.char} pointerEvents="none">
            {/* 친구가 생기는 순간: 회색 실루엣 → 몸이 진해지고 → 유형 색 머리카락이 하나씩 돋는다 */}
            {r ? <FriendCharacter colors={tuftsOf(type)} size={230} silhouette delay={500} /> : <FriendCharacter colors={tuftsOf(type)} size={230} silhouette bald breathe={false} />}
          </View>
        </View>

        {r && (
          <View style={{ paddingHorizontal: space.lg, marginTop: space.lg }}>
            <SymptomCard deg={deg} changes={{}} onPress={() => router.push(`/report/${obs!.id}`)} />
          </View>
        )}
      </ScrollView>

      <SafeAreaView edges={['bottom']} style={s.footer}>
        <Button label="내 고민 고르기" disabled={!r}
          onPress={() => router.push({ pathname: '/onboarding/concern', params: { type } })} />
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.canvas },
  hero: { backgroundColor: palette.violet, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl, minHeight: 420, overflow: 'hidden' },
  top: { height: 44, justifyContent: 'center', paddingHorizontal: space.md },
  back: { position: 'absolute', left: space.md, zIndex: 1 },
  heroBody: { paddingHorizontal: space.lg, marginTop: space.lg, gap: space.sm, maxWidth: 260 },
  chip: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: radius.full, paddingHorizontal: 12, paddingVertical: 6 },
  title: { fontSize: 34, lineHeight: 42, fontWeight: '800', letterSpacing: -1, color: '#FFFFFF' },
  body: { lineHeight: 22 },
  char: { position: 'absolute', right: -16, bottom: -40 },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.sm, backgroundColor: color.bg.canvas },
});
