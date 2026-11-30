import { router } from 'expo-router';
import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { pickPhoto } from '@/capture/pickPhoto';
import { Button, Card, NavBar, Notice, Screen, Text } from '@/components/ui';
import {
  BENCH_VARIANTS,
  type BenchKey,
  type BenchResult,
  type E2EResult,
  e2eToText,
  MEASURED_RUNS,
  memorySupported,
  resultsToText,
  runBenchmark,
  runEndToEnd,
  WARMUP_RUNS,
} from '@/analysis/benchmark';
import { DEVICE_MODEL } from '@/analysis';
import { color, space } from '@/theme/tokens';

const f = (v: number | null | undefined, d = 1) => (v == null ? '-' : v.toFixed(d));

/** 모델 성능 실험: 추론속도(워밍업 3 + 측정 20), 메모리, 모델 크기 */
export default function BenchScreen() {
  const [results, setResults] = useState<BenchResult[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [running, setRunning] = useState<BenchKey | 'all' | null>(null);
  const [progress, setProgress] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [e2e, setE2e] = useState<E2EResult[]>([]);
  const [e2eErrors, setE2eErrors] = useState<Record<string, string>>({});

  async function choosePhoto() {
    const r = await pickPhoto();
    if (r.kind === 'picked') {
      setPhoto(r.uri);
      setE2e([]);
      setE2eErrors({});
    }
  }

  /** 실제 사진 한 장으로 사진 → 결과 전체 시간 (모델 하나씩 차례로) */
  async function startE2E() {
    if (running || !photo) return;
    setRunning('all');
    setE2e([]);
    setE2eErrors({});
    for (const v of BENCH_VARIANTS) {
      try {
        const r = await runEndToEnd(v.key, photo, (t) => setProgress(`${v.key}: ${t}`));
        setE2e((prev) => [...prev, r]);
      } catch (e) {
        setE2eErrors((prev) => ({ ...prev, [v.key]: (e as Error).message ?? String(e) }));
      }
    }
    setProgress('');
    setRunning(null);
  }

  async function runOne(key: BenchKey) {
    try {
      const r = await runBenchmark(key, (t) => setProgress(`${key}: ${t}`));
      setResults((prev) => [...prev.filter((x) => x.key !== key), r]);
      setErrors((prev) => {
        const { [key]: _drop, ...rest } = prev;
        return rest;
      });
    } catch (e) {
      setErrors((prev) => ({ ...prev, [key]: (e as Error).message ?? String(e) }));
    }
  }

  async function start(which: BenchKey | 'all') {
    if (running) return;
    setRunning(which);
    // 모델을 하나씩 차례로 (동시에 돌리면 서로 시간·메모리를 방해한다)
    for (const v of BENCH_VARIANTS) {
      if (which === 'all' || which === v.key) await runOne(v.key);
    }
    setProgress('');
    setRunning(null);
  }

  const ordered = BENCH_VARIANTS.map((v) => results.find((r) => r.key === v.key)).filter((r): r is BenchResult => Boolean(r));

  return (
    <Screen
      header={<NavBar title="모델 성능 실험" leading="back" onLeading={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
      footer={
        <>
          <Button label={running ? (progress || '실행 중…') : '모두 실행'} loading={running !== null} onPress={() => start('all')} />
          {ordered.length > 0 && (
            <Button variant="secondary" label="결과 복사·공유" onPress={() => Share.share({ message: resultsToText(ordered) + e2eToText(e2e) })} />
          )}
        </>
      }>
      <Notice tone={DEVICE_MODEL === 'tflite' ? 'subtle' : 'warn'}>
        <Text variant="label">{DEVICE_MODEL === 'tflite'
          ? '앱 분석 모델: TFLite fp16 (실제 모델)'
          : '앱 분석 모델: 가짜 모델(mock)이에요. 두피 판정과 점수가 실제 모델 결과가 아니에요. 서버를 EXPO_PUBLIC_DEVICE_MODEL 없이 다시 띄워 주세요.'}</Text>
      </Notice>
      <Notice>
        <Text variant="label">{`같은 가짜 사진 한 장으로 워밍업 ${WARMUP_RUNS}회 후 ${MEASURED_RUNS}회를 재요. 모델은 하나씩 차례로 돌려요. 측정 중에는 화면을 켜 두고 다른 앱은 닫아 주세요.`}</Text>
      </Notice>
      {!memorySupported() && (
        <Notice tone="warn">
          <Text variant="label">{'메모리는 이 빌드에서 잴 수 없어요. 메모리 측정 코드가 들어간 개발용 빌드로 다시 빌드해야 보여요. 속도와 크기는 지금도 돼요.'}</Text>
        </Notice>
      )}

      <Card tone="subtle" style={{ gap: space.xs }}>
        <Text variant="headline">전체 시간 (사진 → 결과)</Text>
        <Text variant="label">
          {'앱이 사진 한 장을 분석할 때 걸리는 시간 전체예요. 사진 읽기·품질 검사, 전처리(자르기·리사이즈·JPEG 디코드), 모델 추론, 후처리를 모두 포함해요. 아래 "추론"은 이 중 모델 추론만 잰 값이에요. 렌즈로 찍은 실제 두피 사진 한 장을 골라 주세요.'}
        </Text>
        <View style={st.rowBetween}>
          <Button variant="secondary" label={photo ? '다른 사진 고르기' : '사진 고르기'} disabled={running !== null} onPress={choosePhoto} style={{ minHeight: 40 }} />
          <Button label="전체 시간 재기" disabled={!photo || running !== null} onPress={startE2E} style={{ minHeight: 40 }} />
        </View>
        {photo && <Text variant="label" color={color.text.tertiary}>사진을 골랐어요</Text>}
        {Object.entries(e2eErrors).map(([k, m]) => (
          <Text key={k} variant="label" color={color.status.worsened}>{`${k} 실패: ${m}`}</Text>
        ))}
        {e2e.map((r) => (
          <View key={r.key} style={{ gap: 2, marginTop: space.xs }}>
            <Text variant="bodyStrong">{r.key}</Text>
            <Line k="전체 평균 / 중앙값" v={`${f(r.total.mean)} / ${f(r.total.median)} ms`} strong />
            <Line k="표준편차 / p95" v={`${f(r.total.std)} / ${f(r.total.p95)} ms`} />
            <Line k="최소 ~ 최대" v={`${f(r.total.min)} ~ ${f(r.total.max)} ms`} />
            <Line k="사진 읽기·품질 검사 (평균)" v={`${f(r.stages.qualityMs)} ms`} />
            <Line k="전처리 (평균)" v={`${f(r.stages.preprocessMs)} ms`} />
            <Line k="모델 추론 (평균)" v={`${f(r.stages.inferMs)} ms`} />
            <Line k="후처리 (평균)" v={`${f(r.stages.postprocessMs)} ms`} />
            <Line k={`워밍업 ${WARMUP_RUNS}회`} v={r.warmup.map((x) => f(x, 0)).join(', ') + ' ms'} />
            {r.scores && (
              <View style={{ gap: 2, marginTop: space.xs }}>
                <Text variant="caption" color={color.text.secondary}>유형별 점수 (40~100점, 높을수록 좋음)</Text>
                {r.scores.map((x) => (
                  <Line key={x.key} k={`${x.name} (등급 ${x.grade})`} v={`${f(x.score)}점`} strong />
                ))}
              </View>
            )}
          </View>
        ))}
      </Card>

      {BENCH_VARIANTS.map((v) => {
        const r = results.find((x) => x.key === v.key);
        const err = errors[v.key];
        return (
          <Card key={v.key} tone="subtle" style={{ gap: space.xs }}>
            <View style={st.rowBetween}>
              <Text variant="headline" style={{ flex: 1 }}>{v.label}</Text>
              <Button variant="secondary" label="이것만" disabled={running !== null} onPress={() => start(v.key)} style={{ minHeight: 36 }} />
            </View>
            {err && <Text variant="label" color={color.status.worsened}>{`실패: ${err}`}</Text>}
            {r && <Result r={r} />}
            {!r && !err && <Text variant="label" color={color.text.tertiary}>아직 안 쟀어요</Text>}
          </Card>
        );
      })}

      {ordered.length > 1 && <Compare results={ordered} />}
    </Screen>
  );
}

function Result({ r }: { r: BenchResult }) {
  const s = r.stats;
  const m = r.memory;
  const pssDelta = m && m.before.pssMb != null && m.afterRuns.pssMb != null ? m.afterRuns.pssMb - m.before.pssMb : null;
  return (
    <View style={{ gap: 2 }}>
      <Line k="모델 크기" v={`${f(r.sizeMb, 2)} MB`} />
      <Line k="불러오기" v={`${f(r.loadMs, 0)} ms`} />
      <Line k="추론 평균" v={`${f(s.mean)} ms`} strong />
      <Line k="추론 중앙값" v={`${f(s.median)} ms`} strong />
      <Line k="표준편차 / p95" v={`${f(s.std)} / ${f(s.p95)} ms`} />
      <Line k="최소 ~ 최대" v={`${f(s.min)} ~ ${f(s.max)} ms`} />
      <Line k={`워밍업 ${WARMUP_RUNS}회`} v={r.warmup.map((x) => f(x, 0)).join(', ') + ' ms'} />
      <Line k="초당 추론" v={`${f(1000 / s.mean)} 회`} />
      {m ? (
        <>
          <Line k="메모리 PSS (전 → 로딩 후 → 실행 후)" v={`${f(m.before.pssMb, 0)} → ${f(m.afterLoad.pssMb, 0)} → ${f(m.afterRuns.pssMb, 0)} MB`} />
          <Line k="PSS 증가분" v={`${f(pssDelta)} MB`} strong />
          <Line k="네이티브 힙 (실행 후)" v={`${f(m.afterRuns.nativeHeapMb, 0)} MB`} />
          <Line k="RSS / 최고 RSS" v={`${f(m.afterRuns.rssMb, 0)} / ${f(m.afterRuns.peakRssMb, 0)} MB`} />
        </>
      ) : (
        <Line k="메모리" v="측정 불가 (재빌드 필요)" />
      )}
      <Line k="출력 흔들림" v={r.outputDrift === 0 ? '없음 (매번 같음)' : r.outputDrift.toExponential(1)} />
    </View>
  );
}

/** 모델끼리 한눈에: 중앙값 속도 기준 */
function Compare({ results }: { results: BenchResult[] }) {
  const base = results[0];
  return (
    <Card style={{ gap: space.xs }}>
      <Text variant="headline">{`한눈에 비교 (기준: ${base.key} 중앙값)`}</Text>
      {results.map((r) => (
        <View key={r.key} style={st.rowBetween}>
          <Text variant="bodyStrong" style={{ width: 70 }}>{r.key}</Text>
          <Text variant="label" style={{ flex: 1, textAlign: 'right' }}>
            {`${f(r.stats.median)}ms · ${f(r.sizeMb, 1)}MB · ×${f(base.stats.median / r.stats.median, 2)}`}
          </Text>
        </View>
      ))}
    </Card>
  );
}

function Line({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <View style={st.rowBetween}>
      <Text variant="label" style={{ flex: 1 }}>{k}</Text>
      <Text variant={strong ? 'bodyStrong' : 'label'}>{v}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
});
