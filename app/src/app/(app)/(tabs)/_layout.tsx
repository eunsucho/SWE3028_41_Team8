import { Tabs } from 'expo-router';

import { Icon, type IconName } from '@/components/Icon';
import { color } from '@/theme/tokens';

const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ color: c }: { color: unknown }) => <Icon name={icon} color={typeof c === 'string' ? c : undefined} />,
});

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: color.text.accent, tabBarInactiveTintColor: color.text.tertiary, tabBarLabelStyle: { fontSize: 11, lineHeight: 14 } }}>
      <Tabs.Screen name="index" options={tab('홈', 'home')} />
      <Tabs.Screen name="history" options={tab('기록', 'history')} />
      <Tabs.Screen name="experiment" options={tab('실험', 'experiment')} />
      <Tabs.Screen name="my" options={tab('마이', 'my')} />
    </Tabs>
  );
}
