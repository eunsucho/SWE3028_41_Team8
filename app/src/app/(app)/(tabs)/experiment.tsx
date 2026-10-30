import { View } from 'react-native';

import { Card, Screen, Text } from '@/components/ui';
import { color, space } from '@/theme/tokens';

// 실험 모드는 10/27~31 인터뷰 결과(Q1~Q7)를 보고 11월 첫 주에 구현한다.
const STEPS = [
  ['시작', '바꾼 제품이나 습관을 적고, 오늘 사진을 기준으로 찍어요.'],
  ['기록', '4주 동안 같은 조건(감은 지 비슷한 시간)으로 주 2번 찍어요.'],
  ['결과', '시작일과 비교해 무엇이 좋아지고 나빠졌는지 근거와 함께 보여드려요.'],
] as const;

export default function Experiment() {
  return (
    <Screen>
      <View style={{ height: space.xl }} />
      <Text variant="caption" color={color.text.accent}>11월 첫 주 오픈</Text>
      <Text variant="title1">{'바꾼 샴푸가\n효과 있는지 확인해요'}</Text>
      <Text color={color.text.secondary}>느낌이 아니라 4주 동안의 기록으로 판단할 수 있게 도와드려요.</Text>
      {STEPS.map(([title, body], i) => (
        <Card key={title} tone="subtle">
          <Text variant="caption" color={color.text.secondary}>{`${i + 1}단계`}</Text>
          <Text variant="headline">{title}</Text>
          <Text color={color.text.secondary}>{body}</Text>
        </Card>
      ))}
    </Screen>
  );
}
