import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Illustration, type ILLUS } from '@/components/Art';
import { Pill, Text } from '@/components/ui';
import type { ChangeType, Experiment } from '@/data';
import { recommendFor, STEP_KEYS, type StepKey } from '@/data/catalog';
import type { ScalpType } from '@/domain/scalpType';
import { color, palette, radius, space } from '@/theme/tokens';

// 원래 해보기 탭의 "이렇게 하나씩 해봐요" 단계 (카드만 작게, Figma 16번 X1 v5)
const STEPS: { key: StepKey; title: string; desc: string; art: keyof typeof ILLUS }[] = [
  { key: 'habit', title: '습관', desc: '감는 습관 바꾸기', art: 'dryer' },
  { key: 'ingredient', title: '성분', desc: '샴푸 바꾸기', art: 'dropper' },
  { key: 'pharmacy', title: '약국', desc: '약사에게 물어보기', art: 'pharmacy' },
  { key: 'clinic', title: '피부과', desc: '피부과 가보기', art: 'stethoscope' },
];
const STEP_OF: Record<ChangeType, StepKey> = { habit: 'habit', shampoo: 'ingredient', add_product: 'ingredient', custom: 'ingredient' };
const CARD_W = 128;
const GAP = 8;

function openStep(k: StepKey) {
  if (k === 'habit') router.push({ pathname: '/experiments/new', params: { type: 'habit' } });
  else if (k === 'ingredient') router.push({ pathname: '/experiments/new', params: { type: 'shampoo' } });
  else router.push(`/step/${k}`);
}

export function StepCards({ experiments, scalpType }: { experiments: Experiment[]; scalpType: ScalpType | null }) {
  const running = experiments.find((e) => e.status === 'running') ?? null;
  const past = experiments.filter((e) => e.status !== 'running');
  const rec = recommendFor(scalpType);
  const doneSteps = new Set(past.map((e) => STEP_OF[e.change_type]));
  const nowStep = running ? STEP_OF[running.change_type] : null;
  const currentIndex = nowStep ? STEPS.findIndex((st) => st.key === nowStep) : Math.max(STEP_KEYS.indexOf(rec.startStep), doneSteps.has('habit') ? 1 : 0);

  return (
    <View style={{ gap: space.sm }}>
      <View style={{ gap: 2 }}>
        <Text variant="title2">이렇게 하나씩 해봐요</Text>
        <Text variant="caption" color={color.text.secondary}>{scalpType && !nowStep ? rec.message : '4주 해보고 그대로면 다음 단계로 넘어가요'}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg, gap: GAP }}
        contentOffset={{ x: Math.max(0, (currentIndex - 1) * (CARD_W + GAP)), y: 0 }}>
        {STEPS.map((st, i) => {
          const now = st.key === nowStep || (!nowStep && i === currentIndex);
          const done = doneSteps.has(st.key) && st.key !== nowStep;
          const status = st.key === nowStep ? '하는 중' : done ? '해봤어요' : st.key === 'clinic' ? '필요하면' : '다음';
          return (
            <Pressable key={st.key} onPress={() => openStep(st.key)} accessibilityRole="button" accessibilityLabel={`${i + 1}단계 ${st.title}, ${status}`}
              style={[s.card, now && s.now]}>
              <Illustration name={st.art} size={58} style={{ alignSelf: 'center' }} />
              <Text variant="micro" color={now ? palette.violet : color.text.secondary}>{`${i + 1}단계 · ${st.title}`}</Text>
              <Text variant="bodyStrong" numberOfLines={1}>{st.desc}</Text>
              <View style={{ marginTop: 4 }}>
                <Pill label={status} bg={st.key === nowStep ? palette.violet : color.bg.subtle} fg={st.key === nowStep ? '#FFFFFF' : color.text.secondary} />
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  card: { width: CARD_W, borderRadius: radius.lg, borderWidth: 1, borderColor: color.border.default, padding: 10, gap: 2, backgroundColor: '#FFFFFF' },
  now: { backgroundColor: palette.lavender, borderColor: palette.violetSoft, borderWidth: 2 },
});
