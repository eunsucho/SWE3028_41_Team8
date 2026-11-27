import { Tabs } from 'expo-router';

import { TabBar } from '@/components/TabBar';

// 홈 · 기록 · [찍기] · 성분 · 마이 (Figma 16번 "홈에 해보기 카드" 줄, 2026-11-25).
// 해보기 탭은 없앴다: 진행 중인 해보기와 단계 안내는 홈, 지난 기간은 기록 탭.
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar state={props.state} />}>
      <Tabs.Screen name="index" options={{ title: '홈' }} />
      <Tabs.Screen name="history" options={{ title: '기록' }} />
      <Tabs.Screen name="ingredients" options={{ title: '성분' }} />
      <Tabs.Screen name="my" options={{ title: '마이' }} />
    </Tabs>
  );
}
