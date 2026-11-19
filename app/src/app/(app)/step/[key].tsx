import { router, useLocalSearchParams } from 'expo-router';
import { Linking, View } from 'react-native';

import { Illustration } from '@/components/Art';
import { Button, NavBar, Screen, Text } from '@/components/ui';
import { INGREDIENT } from '@/data/ingredients';
import { color, palette, space } from '@/theme/tokens';

// 해보기 3단계(약국)·4단계(피부과) 안내. 진단하지 않고, 약은 성분명으로만, 늘 약사·의사에게 넘긴다.
// 약에는 구매 링크·제품 목록을 달지 않는다 (약사법 제44조·제61조의2).
const CONTENT = {
  pharmacy: {
    art: 'pharmacy' as const,
    accent: palette.violet,
    step: '3단계 · 약국',
    title: '약국에서 케토코나졸\n샴푸를 물어보세요',
    sub: '샴푸를 바꿔 4주 해봤는데 비듬과 붉은기가 그대로라면, 처방 없이 살 수 있는 약 샴푸가 있어요.',
    sections: [
      ['어떤 약이에요', INGREDIENT.ketoconazole.what],
      ['근거', INGREDIENT.ketoconazole.evidence],
      ['약사에게 꼭 물어보세요', `${INGREDIENT.ketoconazole.pharmacy} ${INGREDIENT.ketoconazole.caution} 두피로그는 진단하지 않아요.`],
      ['탈모가 걱정이라면', `${INGREDIENT.minoxidil.what} ${INGREDIENT.minoxidil.caution} ${INGREDIENT.minoxidil.pharmacy}`],
    ],
  },
  clinic: {
    art: 'stethoscope' as const,
    accent: palette.rose,
    step: '4단계 · 피부과',
    title: '피부과에서\n진료를 받아 보세요',
    sub: '이럴 땐 샴푸나 약을 바꾸기 전에 먼저 진료를 받는 게 좋아요.',
    sections: [
      ['바로 가면 좋은 경우', '진물이나 고름이 보여요 · 아프거나 화끈거려요 · 머리카락이 갑자기 많이 빠져요 · 동그랗게 빠진 자리가 있어요'],
      ['가져가면 좋은 것', '두피로그 기록. 언제부터 어떻게 달라졌는지 의사가 한눈에 볼 수 있어요.'],
      ['알아 두세요', '두피로그는 사진으로 살펴본 기록이에요. 의료 진단이 아니에요.'],
    ],
  },
};

export default function StepScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const c = CONTENT[key === 'clinic' ? 'clinic' : 'pharmacy'];
  return (
    <Screen header={<NavBar leading="back" onLeading={() => router.back()} />}
      footer={key === 'clinic' ? (
        <>
          <Button label="기록 요약 만들기" onPress={() => router.push('/summary')} />
          <Button variant="secondary" label="가까운 피부과 찾기" onPress={() => Linking.openURL('https://map.naver.com/p/search/피부과').catch(() => {})} />
        </>
      ) : (
        <Button label="기록 요약 만들기" onPress={() => router.push('/summary')} />
      )}>
      <Illustration name={c.art} size={200} style={{ alignSelf: 'center' }} />
      <Text variant="label" color={c.accent} style={{ fontWeight: '700' }}>{c.step}</Text>
      <Text variant="title1">{c.title}</Text>
      <Text color={color.text.secondary}>{c.sub}</Text>
      {c.sections.map(([h, b]) => (
        <View key={h} style={{ borderTopWidth: 1, borderTopColor: color.border.default, paddingTop: space.md, gap: 6 }}>
          <Text variant="caption" color={h === '약사에게 꼭 물어보세요' ? palette.rose : c.accent} style={{ fontWeight: '600' }}>{h}</Text>
          <Text>{b}</Text>
        </View>
      ))}
    </Screen>
  );
}
