import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TypeWorld } from '@/components/doppel/World';
import { useReduceMotion } from '@/components/FriendCharacter';
import { SymptomSummary } from '@/components/home/SymptomSummary';
import { HairScores } from '@/components/onboarding/HairScores';
import { PhotoFrame, TextButton, TopBar, useStageWidth } from '@/components/onboarding/kit';
import { Button, Screen, Text } from '@/components/ui';
import { backend, type Observation } from '@/data';
import { TYPE_RESULT } from '@/domain/firstTrial';
import { placeLine, worstSpot } from '@/domain/spots';
import { TYPE_NAME } from '@/domain/scalpDegree';
import { displayDegrees, isSevere } from '@/domain/symptoms';
import { goHome } from '@/state/firstCapture';
import { palette, soft, space } from '@/theme/tokens';

/**
 * 첫 촬영 결과 = 두피 유형 (Figma 26번 11 → 12).
 * 머리카락이 점수만큼 자란 뒤(HairScores) 유형 장면이 열리고, 아래 흰 면에서 내 사진과 증상 요약을 본다. 그다음 고민 고르기(concern)로.
 */
export default function FirstResult() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [obs, setObs] = useState<Observation | null>(null);
  const [failed, setFailed] = useState(false);
  const [uri, setUri] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [hop, setHop] = useState(0);
  const reduce = useReduceMotion();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const width = useStageWidth();

  useEffect(() => {
    if (!id) return;
    // 정밀로 찍었으면 종합 결과와 가장 심한 자리 사진
    backend.listObservations(5).then((l) => l.find((o) => o.id === id && o.spots) ?? backend.getObservation(id)).then((o) => {
      setObs(o);
      setFailed(!o?.result);
      if (o) backend.imageUrl((o.spots ? o.spots[worstSpot(o.spots)]! : o).image_path).then(setUri, () => {});
    }, () => setFailed(true));
  }, [id]);

  const reveal = useCallback(() => setRevealed(true), []);
  const r = obs?.result;
  const show = Boolean(r) && (revealed || reduce === true);
  const [rise] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!show) return;
    if (reduce) { rise.setValue(1); return; }
    Animated.timing(rise, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const t = setTimeout(() => setHop((v) => v + 1), 350);
    return () => clearTimeout(t);
  }, [show, reduce, rise]);

  if (failed) {
    return (
      <Screen footer={<Button label="홈으로" onPress={goHome} />}>
        <View style={{ height: space.xxxl }} />
        <Text variant="title1">결과를 불러오지 못했어요</Text>
        <Text>인터넷 연결을 확인해 주세요. 사진은 저장돼 있어요.</Text>
      </Screen>
    );
  }
  if (!r || reduce == null) return <View style={{ flex: 1, backgroundColor: soft.stage[0] }} />;

  const type = r.scalp_type ?? 'normal';
  const deg = displayDegrees(r);
  if (!show) return <HairScores deg={deg} onDone={reveal} />;

  const worldH = 490 + insets.top;
  const up = (from: number) => ({ opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] });
  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: space.lg }} showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => setHop((v) => v + 1)} accessibilityLabel="두플갱어">
          <TypeWorld type={type} width={win.width} height={worldH} floor={insets.top + 382} body={Math.min(width * 0.62, 250)} hop={hop} greasy={isSevere(deg.oil)}>
            <Animated.View style={[s.words, { top: insets.top + 56 }, up(14)]}>
              <Text style={s.soft}>내 두피는</Text>
              <Text style={s.big}>{type === 'normal' ? '양호한 두피예요' : `${TYPE_NAME[type]} 두피예요`}</Text>
              <Text style={s.soft}>{TYPE_RESULT[type]}</Text>
            </Animated.View>
          </TypeWorld>
        </Pressable>
        <View style={{ position: 'absolute', left: 0, right: 0, top: insets.top }}><TopBar onBack={null} /></View>
        <Animated.View style={[s.sheet, up(60)]}>
          <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center' }}>
            <Text variant="headline" style={{ fontSize: 18, marginLeft: 8, marginBottom: 14 }}>{obs?.spots ? placeLine(obs.spots).replace('\n', ' ') : '내 사진에서 본 것'}</Text>
            <View style={s.card}>
              <PhotoFrame uri={uri} width={Math.min(width, 440) - 40 - 24} frame={0} radius={20} shadow={false} />
              <View style={{ paddingHorizontal: 10, paddingTop: 16, paddingBottom: 12 }}><SymptomSummary deg={deg} /></View>
            </View>
          </View>
        </Animated.View>
      </ScrollView>
      <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Button label="내 고민 고르기" onPress={() => router.push({ pathname: '/onboarding/concern', params: { type } })} />
        <TextButton label="여기까지 보고 홈으로" onPress={goHome} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: soft.page },
  words: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  soft: { fontSize: 17, lineHeight: 25, fontWeight: '500', color: palette.ink, opacity: 0.72 },
  big: { fontSize: 36, lineHeight: 48, fontWeight: '800', letterSpacing: -1.8, color: palette.ink },
  sheet: { marginTop: -38, borderTopLeftRadius: 34, borderTopRightRadius: 34, backgroundColor: soft.page, paddingTop: 28, paddingHorizontal: 20 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 30, padding: 12, boxShadow: soft.shadow },
  footer: { width: '100%', maxWidth: 440, alignSelf: 'center', paddingHorizontal: 24, paddingTop: space.sm, backgroundColor: soft.page },
});
