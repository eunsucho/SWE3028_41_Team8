import { router, useLocalSearchParams } from 'expo-router';
import { Linking, View } from 'react-native';

import { Illustration } from '@/components/Art';
import { Button, NavBar, Screen, Text } from '@/components/ui';
import { ingredient } from '@/data/catalog';
import { color, palette, space } from '@/theme/tokens';

// 약국 안내에 쓰는 두 성분은 앱 예비본에도 늘 있다
const KETO = ingredient('ketoconazole')!;
const MINOX = ingredient('minoxidil')!;

// 해보기 3단계(약국)·4단계(피부과) 안내. 진단하지 않고, 약은 성분명으로만, 늘 약사·의사에게 넘긴다.
// 약에는 구매 링크·제품 목록을 달지 않는다 (약사법 제44조·제61조의2).
const CONTENT = {
  pharmacy: {
    art: 'pharmacy' as const,
    accent: palette.violet,
    step: '3단계 · 약국',
    title: '약국에서 케토코나졸\n샴푸를 물어보세요',
    sub: '샴푸를 바꿔 봤는데 비듬과 붉은기가 그대로라면, 처방 없이 살 수 있는 약 샴푸가 있어요.',
    sections: [
      ['어떤 약인가요?', KETO.what],
      ['근거', KETO.evidence],
      ['약사에게 꼭 물어보세요', `${KETO.pharmacy} ${KETO.caution} 두피로그는 진단하지 않아요.`],
      ['탈모가 걱정이라면', `${MINOX.what} ${MINOX.caution} ${MINOX.pharmacy}`],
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
      ['알아 두세요', '본 서비스에서 제공하는 정보는 일반적인 건강 정보이며, 의학적 진단이나 치료를 대체할 수 없습니다.'],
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
      <Text>{c.sub}</Text>
      {c.sections.map(([h, b]) => (
        <View key={h} style={{ borderTopWidth: 1, borderTopColor: color.border.default, paddingTop: space.md, gap: 6 }}>
          <Text variant="caption" color={h === '약사에게 꼭 물어보세요' ? palette.rose : c.accent} style={{ fontWeight: '600' }}>{h}</Text>
          <Text>{b}</Text>
        </View>
      ))}
    </Screen>
  );
}
