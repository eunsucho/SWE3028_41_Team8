import { router, useLocalSearchParams } from 'expo-router';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';

import { Button, NavBar, Pill, Screen, Text } from '@/components/ui';
import { ingredient, isFinderIngredient, productCount, useCatalogVersion } from '@/data/catalog';
import { footnotesFor, GRADE_TEXT } from '@/data/ingredients';
import { SYMPTOM } from '@/domain/symptoms';
import { color, palette, space } from '@/theme/tokens';

const KIND_LABEL = { look: '찾아볼 성분', pharmacy: '약국 성분', caution: '조심할 성분' } as const;

export default function IngredientDetail() {
  const { key } = useLocalSearchParams<{ key: string }>();
  useCatalogVersion();
  const i = key ? ingredient(key) : undefined;
  if (!i) {
    return (
      <Screen header={<NavBar leading="back" onLeading={() => router.back()} />}>
        <Text>찾는 성분이 사전에 없어요.</Text>
      </Screen>
    );
  }
  const filled = i.grade === 'A' ? 3 : i.grade === 'B' ? 2 : i.grade === 'C' ? 1 : 0;
  const n = productCount(i.key);
  const notes = footnotesFor([i.short, i.what, i.evidence, i.caution]);

  return (
    <Screen header={<NavBar leading="back" onLeading={() => router.back()} />}>
      <View style={s.hero}>
        {i.icon ? <Image source={i.icon} style={{ width: 88, height: 88 }} />
          : <View style={s.bang}><Text variant="title1" color={palette.rose}>!</Text></View>}
        <Text variant="title1" style={{ fontSize: 28, lineHeight: 36 }}>{i.name}</Text>
        <Text variant="caption" color={color.text.secondary}>{i.en}</Text>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
          {i.symptoms.map((k) => <Pill key={k} label={SYMPTOM[k].label} bg="#FFFFFF" fg={color.text.primary} size="md" />)}
          <Pill label={KIND_LABEL[i.kind]} bg="#FFFFFF" fg={i.kind === 'caution' ? palette.rose : palette.violet} size="md" />
        </View>
      </View>

      <Section title="하는 일" body={i.what} />
      <View style={s.section}>
        <Text variant="caption" color={palette.violet} style={{ fontWeight: '600' }}>근거</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text variant="title1">{i.grade}</Text>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {[0, 1, 2].map((d) => <View key={d} style={[s.dot, { backgroundColor: d < filled ? palette.violet : color.border.default }]} />)}
          </View>
          <Text variant="caption">{GRADE_TEXT[i.grade]}</Text>
        </View>
        <Text>{i.evidence}</Text>
        {i.doi && (
          <Pressable onPress={() => Linking.openURL(`https://doi.org/${i.doi}`).catch(() => {})} accessibilityRole="link">
            <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }}>연구 보기  ›</Text>
          </Pressable>
        )}
      </View>
      {i.caution && <Section title="주의" body={i.caution} tone={palette.rose} />}
      {i.pharmacy && <Section title="약사에게 꼭 물어보세요" body={`${i.pharmacy} 본 서비스에서 제공하는 정보는 일반적인 건강 정보이며, 의학적 진단이나 치료를 대체할 수 없습니다.`} tone={palette.rose} />}
      {notes.length > 0 && (
        <View style={s.section}>
          <Text variant="caption" color={palette.violet} style={{ fontWeight: '600' }}>알아 두세요</Text>
          {notes.map((t) => <Text key={t} variant="label">{t}</Text>)}
        </View>
      )}
      {/* 약국 성분에는 제품 목록을 달지 않는다 (약사법 제44조·제61조의2) */}
      {isFinderIngredient(i.key) && n > 0 && (
        <Button label={`이 성분이 든 샴푸 ${n}개 보기`} onPress={() => router.push({ pathname: '/shampoos', params: { keys: i.key } })} />
      )}
      {i.kind === 'caution' && n > 0 && (
        <Text variant="label">{`샴푸 ${n}개에 들어 있어요.`}</Text>
      )}
    </Screen>
  );
}

function Section({ title, body, tone = palette.violet }: { title: string; body: string; tone?: string }) {
  return (
    <View style={s.section}>
      <Text variant="caption" color={tone} style={{ fontWeight: '600' }}>{title}</Text>
      <Text>{body}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: palette.lavender, marginHorizontal: -space.lg, marginTop: -space.md, paddingHorizontal: space.lg, paddingVertical: space.xl, gap: 4 },
  bang: { width: 88, height: 88, borderRadius: 44, backgroundColor: palette.pinkSubtle, alignItems: 'center', justifyContent: 'center' },
  section: { borderTopWidth: 1, borderTopColor: color.border.default, paddingTop: space.md, gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
