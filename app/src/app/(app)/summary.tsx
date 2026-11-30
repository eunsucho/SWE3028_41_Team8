import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { LineChart } from '@/components/LineChart';
import { ScalpImage } from '@/components/ScalpImage';
import { Button, NavBar, Screen, Text } from '@/components/ui';
import { backend, type Experiment, type ExperimentDetail, type Observation } from '@/data';
import { formatShortDate, isOpenEnded, parseLocalDate, summarizeExperiment } from '@/domain/experiment';
import { TYPE_NAME } from '@/domain/scalpDegree';
import { recommendFor, useCatalogVersion } from '@/data/catalog';
import { SYMPTOM, symptomDegrees, symptomHeadline, symptomScore, todayHeadline } from '@/domain/symptoms';
import { color, palette, radius, space } from '@/theme/tokens';

type Tried = { exp: Experiment; line: string };

/** Figma E6: 약사·의사에게 보여줄 한 장. 진단 없이 기록만 묶는다 */
export default function Summary() {
  const [done, setDone] = useState<Observation[] | null>(null);
  const [tried, setTried] = useState<Tried[]>([]);
  useCatalogVersion();

  useEffect(() => {
    backend.listObservations(200).then((l) => setDone(l.filter((o) => o.status === 'done' && o.result).reverse())).catch(() => setDone([]));
    backend.listExperiments().then(async (list) => {
      const details = await Promise.all(list.map((e) => backend.getExperimentDetail(e.id).catch(() => null)));
      setTried(details.filter((d): d is ExperimentDetail => Boolean(d)).map((d) => {
        const sm = summarizeExperiment(d.observations, d.baselineIds);
        const ok = sm.status === 'ok' || sm.status === 'too_few';
        return { exp: d.experiment, line: ok ? symptomHeadline(sm.baseline, sm.current, sm.threshold) : '아직 비교할 기록이 적어요' };
      }));
    }).catch(() => {});
  }, []);

  if (!done) return <Screen header={<NavBar leading="close" onLeading={() => router.back()} />}><Text color={color.text.secondary}>불러오는 중…</Text></Screen>;
  if (!done.length) {
    return (
      <Screen header={<NavBar leading="close" onLeading={() => router.back()} />}>
        <Text variant="title1">아직 기록이 없어요</Text>
        <Text>두피를 한 번 찍으면 요약을 만들 수 있어요.</Text>
      </Screen>
    );
  }

  const first = done[0];
  const last = done[done.length - 1];
  const type = last.result?.scalp_type ?? 'normal';
  const focus = recommendFor(type).focus;
  const today = todayHeadline(symptomDegrees(last.result));
  const range = `${formatShortDate(new Date(first.created_at))} ~ ${formatShortDate(new Date(last.created_at))}`;
  const pick = done.length > 10 ? done.filter((_, i) => i % Math.ceil(done.length / 10) === 0 || i === done.length - 1) : done;

  const text = [
    '두피 기록 요약 (두피로그)',
    `${range}, ${done.length}번 촬영`,
    `두피 유형: ${TYPE_NAME[type]} (사진으로 본 결과)`,
    `지금 상태: ${today.title.replace('\n', ' ')}`,
    ...tried.map((t) => `써 본 것: ${t.exp.product_name || t.exp.title} (${formatShortDate(parseLocalDate(t.exp.start_at))}부터) ${t.line}`),
    '본 서비스에서 제공하는 정보는 일반적인 건강 정보이며, 의학적 진단이나 치료를 대체할 수 없습니다.',
  ].join('\n');

  return (
    <Screen header={<NavBar leading="close" onLeading={() => router.back()} />}
      footer={<Button label="공유하기" onPress={() => Share.share({ message: text }).catch(() => {})} />}>
      <View style={s.paper}>
        <Text variant="title2">두피 기록 요약</Text>
        <Text variant="caption" color={color.text.secondary}>{`${range}, ${done.length}번 촬영`}</Text>
        <Row k="두피 유형" v={`${TYPE_NAME[type]} (사진으로 본 결과)`} />
        <Row k="신경 쓰이는 것" v={focus.map((f) => SYMPTOM[f].label).join(', ')} />
        <Row k="지금 상태" v={today.title.replace('\n', ' ')} />
        {tried.length > 0 && <View style={s.hr} />}
        {tried.length > 0 && <Text variant="headline">써 본 것</Text>}
        {tried.map((t) => (
          <View key={t.exp.id} style={{ gap: 2 }}>
            <Text variant="caption" color={color.text.secondary}>{isOpenEnded(t.exp.end_at) ? `${formatShortDate(parseLocalDate(t.exp.start_at))}부터 쓰는 중` : `${formatShortDate(parseLocalDate(t.exp.start_at))}~${formatShortDate(parseLocalDate(t.exp.end_at))}`}</Text>
            <Text variant="bodyStrong">{t.exp.product_name || t.exp.title}</Text>
            <Text variant="caption" color={palette.rose}>{t.line}</Text>
          </View>
        ))}
        <View style={s.hr} />
        <Text variant="headline">{`${focus.map((f) => SYMPTOM[f].label).join('·')} 점수`}</Text>
        <LineChart xLabels={pick.map((o, i) => (i === 0 || i === pick.length - 1 ? formatShortDate(new Date(o.created_at)) : ''))} showValues={false}
          series={focus.map((k) => ({ label: SYMPTOM[k].label, color: SYMPTOM[k].color, textColor: SYMPTOM[k].text,
            values: pick.map((o) => { const v = symptomDegrees(o.result)[k]; return v == null ? null : symptomScore(v); }) }))} />
        <View style={s.hr} />
        <Text variant="headline">처음과 지금</Text>
        <View style={{ flexDirection: 'row', gap: space.xs }}>
          <View style={{ flex: 1, gap: 4 }}><ScalpImage imagePath={first.image_path} /><Text variant="caption" color={color.text.secondary}>{formatShortDate(new Date(first.created_at))}</Text></View>
          <View style={{ flex: 1, gap: 4 }}><ScalpImage imagePath={last.image_path} /><Text variant="caption" color={color.text.secondary}>{formatShortDate(new Date(last.created_at))}</Text></View>
        </View>
        <Text variant="micro" color={color.text.tertiary}>사진으로 살펴본 참고 기록이에요. 의료 진단이 아니에요.</Text>
      </View>
    </Screen>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.md }}>
      <Text variant="caption" color={color.text.secondary} style={{ width: 88 }}>{k}</Text>
      <Text variant="label" style={{ flex: 1 }}>{v}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  paper: { borderWidth: 1, borderColor: color.border.default, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  hr: { height: 1, backgroundColor: color.border.default, marginVertical: space.xs },
});
