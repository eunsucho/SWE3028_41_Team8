import { Tabs } from 'expo-router';

import { TabBar } from '@/components/TabBar';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar state={props.state} />}>
      <Tabs.Screen name="index" options={{ title: '홈' }} />
      <Tabs.Screen name="experiment" options={{ title: '해보기' }} />
      <Tabs.Screen name="ingredients" options={{ title: '성분' }} />
      <Tabs.Screen name="my" options={{ title: '마이' }} />
      {/* 기록 목록은 홈의 "전체 촬영 보기"로 들어간다 */}
      <Tabs.Screen name="history" options={{ title: '전체 촬영', href: null }} />
    </Tabs>
  );
}
