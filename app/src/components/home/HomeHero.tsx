import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LivelyCharacter } from '@/components/Art';
import { Text } from '@/components/ui';
import { TYPE_NAME } from '@/domain/scalpDegree';
import type { ScalpType } from '@/domain/scalpType';
import { todayHeadline, topSymptom, verdictOf, type SymptomScores } from '@/domain/symptoms';
import { palette, radius, space } from '@/theme/tokens';

const CHAR = 250;
const HERO_MIN = 336; // 상태 표시줄 아래 높이 (Figma 19번 H1 히어로 390 − 54)

function batchim(word: string): boolean {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0;
}

/**
 * 홈 맨 위 보라 구간 (Figma 19번 H1, 11/29): 왼쪽 위 글씨(내 두피 유형·오늘 한 줄), 오른쪽 아래 큰 캐릭터.
 * 이번 주 7칸은 빠지고 한 달 달력이 아래 카드로 (MonthCard).
 */
export function HomeHero({ type, deg }: { type: ScalpType; deg: SymptomScores }) {
  const insets = useSafeAreaInsets();
  const top = topSymptom(deg);
  const head = todayHeadline(deg);

  return (
    <View style={[s.hero, { paddingTop: insets.top + space.xxl, minHeight: insets.top + HERO_MIN }]}>
      <View style={s.char} pointerEvents="none">
        <LivelyCharacter type={type} size={CHAR} />
      </View>
      <View style={s.text}>
        <Text variant="caption" color={palette.violetPale} style={{ fontWeight: '600' }}>내 두피 유형</Text>
        <Text style={s.name}>{TYPE_NAME[type]}</Text>
        <Text variant="body" color="rgba(255,255,255,0.9)" style={{ marginTop: space.xs }}>
          {top ? (
            <>
              {'오늘은 '}
              <Text variant="body" color="#FFB5CC" style={{ fontWeight: '700' }}>{`${top.label}${batchim(top.label) ? '이' : '가'} ${verdictOf(deg[top.key] ?? 0)}`}</Text>
              {` 단계예요.\n${head.rest}`}
            </>
          ) : '오늘은 다섯 가지 모두 양호해요.'}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  hero: {
    backgroundColor: palette.violet, paddingHorizontal: space.xl,
    borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl, overflow: 'hidden',
  },
  char: { position: 'absolute', right: -14, bottom: 6 }, // 11/29 피드백: 더 내려가면 얼굴이 가장자리에 걸림
  text: { maxWidth: 220, gap: 2 },
  name: { fontSize: 32, lineHeight: 40, fontWeight: '800', letterSpacing: -1, color: '#FFFFFF' },
});
