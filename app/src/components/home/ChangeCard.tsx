import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { Illustration, ILLUS_OF } from '@/components/Art';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/ui';
import type { Experiment } from '@/data';
import { experimentProgress, formatShortDate, parseLocalDate } from '@/domain/experiment';
import { soft } from '@/theme/tokens';

/** 홈의 쓰는 제품 줄 (Figma 26번 16). 쓰는 중이면 그 기간 화면으로, 없으면 바꾼 것 알려주기로 */
export function ChangeCard({ running }: { running: Experiment | null }) {
  const p = running && experimentProgress(running);
  const bottle = !running || running.change_type === 'shampoo';
  return (
    <Pressable onPress={() => router.push(running ? `/experiments/${running.id}` : '/experiments/new')} accessibilityRole="button" style={s.card}>
      {bottle
        ? <Image source={require('../../../assets/onboarding/bottle.png')} style={{ width: 30, height: 54 }} resizeMode="contain" accessibilityIgnoresInvertColors />
        : <Illustration name={ILLUS_OF[running.change_type]} size={48} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" style={{ fontSize: 16 }} numberOfLines={2}>{running ? running.product_name || running.title : '샴푸나 습관을 바꿨나요?'}</Text>
        <Text variant="caption" color={soft.sub}>
          {running && p ? (p.day <= 1 ? '오늘부터 기록 중' : `${formatShortDate(parseLocalDate(running.start_at))}부터 ${p.day}일째`) : '바꾸기 전과 비교해 볼 수 있어요'}
        </Text>
      </View>
      <Icon name="chevron-right" size={18} color="#B4B0BF" />
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 78, borderRadius: 26, paddingHorizontal: 22, paddingVertical: 12, backgroundColor: '#FFFFFF', boxShadow: soft.shadow },
});
