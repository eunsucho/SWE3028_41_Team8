import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LivelyCharacter } from '@/components/Art';
import { WeekStrip } from '@/components/Stamps';
import { Text } from '@/components/ui';
import type { Observation } from '@/data';
import { TYPE_NAME } from '@/domain/scalpDegree';
import type { ScalpType } from '@/domain/scalpType';
import { todayHeadline, topSymptom, type SymptomScores } from '@/domain/symptoms';
import { palette, radius, space } from '@/theme/tokens';

const PILL_H = 60; // WeekStrip onColor 알약 높이
const PAD_B = 20;
const CHAR = 188;

/**
 * 홈 맨 위 보라 구간 (Figma 16번 X1 v5): 왼쪽 글씨(유형·오늘 상태), 오른쪽 아래 캐릭터, 맨 아래 이번 주 7칸.
 * 캐릭터 아랫단은 알약 줄 뒤로 숨는다 (몸통을 늘려 붙이지 않는다 — "징그럽다" 피드백).
 */
export function HomeHero({ type, deg, observations, nextShoot }:
  { type: ScalpType; deg: SymptomScores; observations: Observation[]; nextShoot: string | null }) {
  const insets = useSafeAreaInsets();
  const top = topSymptom(deg);
  const head = todayHeadline(deg);
  const [first, second] = head.title.split('\n');

  return (
    <View style={[s.hero, { paddingTop: insets.top + space.lg }]}>
      <View style={[s.char, { bottom: PAD_B + PILL_H - 34 }]} pointerEvents="none">
        <LivelyCharacter type={type} size={CHAR} />
      </View>
      <View style={s.text}>
        <Text variant="caption" color={palette.violetPale} style={{ fontWeight: '600' }}>내 두피 유형</Text>
        <Text style={s.name}>{TYPE_NAME[type]}</Text>
        <Text variant="body" color="rgba(255,255,255,0.86)" style={{ marginTop: space.sm }}>
          {top ? (
            <>
              {'오늘은 '}
              <Text variant="body" color="#FFB5CC" style={{ fontWeight: '700' }}>{top.label}</Text>
              {`${first.slice(top.label.length)} ${second}.`}
            </>
          ) : `오늘은 ${first} ${second}.`}
          {top ? `\n${head.rest}` : ''}
        </Text>
      </View>
      <View style={{ height: 64 }} />
      <WeekStrip observations={observations} nextShoot={nextShoot} onColor />
    </View>
  );
}

const s = StyleSheet.create({
  hero: {
    backgroundColor: palette.violet, paddingHorizontal: space.lg, paddingBottom: PAD_B,
    borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl, overflow: 'hidden',
  },
  char: { position: 'absolute', right: 8 },
  text: { maxWidth: 210, gap: 2 },
  name: { fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: -1, color: '#FFFFFF' },
});
