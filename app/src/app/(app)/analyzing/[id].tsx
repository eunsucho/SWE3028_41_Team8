import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { SpotStrip } from '@/capture/SpotGuide';
import { placesWord, SPOTS } from '@/capture/spots';
import { Doppel } from '@/components/Doppel';
import { Gradient, PhotoFrame, Stage, TextButton, Title, TopBar, useStageWidth } from '@/components/onboarding/kit';
import { Button } from '@/components/ui';
import { backend, type Observation } from '@/data';
import { josa } from '@/domain/firstTrial';
import { goHome } from '@/state/firstCapture';
import { soft } from '@/theme/tokens';

// 서버가 오래 답이 없으면 무한 대기 대신 다시 시도를 보여준다
const TIMEOUT_MS = 60_000;
// 정밀 촬영은 한 장씩 차례로 분석하므로 한 장마다 더 기다린다
const TIMEOUT_MORE_MS = 20_000;
// 서버가 요청을 아예 못 받았으면(상태가 계속 uploaded) 더 빨리 알려준다
const NOT_STARTED_MS = 15_000;
// 실시간 알림을 놓쳐도 멈춰 있지 않게 몇 초마다 직접 읽는다.
// 폰 안 분석은 화면이 구독을 마치기 전에 끝나(실패해) 버릴 수 있다 (11/23 실기기: 실패했는데 계속 도는 화면)
const POLL_MS = 3_000;
// 진행 막대: 이 시간에 걸쳐 90%까지 천천히 차고, 결과가 오면 끝까지 (실제 분석은 한 번에 끝난다)
const BAR_MS = 9_000;
const DONE_PAUSE_MS = 700;

const ERROR_COPY = {
  quality_low: { title: '사진이 흐리거나 어두워요', body: '렌즈를 두피에 밀착시키고\n조명을 켠 뒤 다시 찍어 주세요.', action: 'reshoot' },
  // 두피 판정 헤드가 두피가 아니라고 본 사진 (초점이 안 맞거나 렌즈가 떠 있을 때 포함). 다시 찍기를 권하고, 이 사진으로 계속할 수도 있다
  not_scalp: { title: '두피가 잘 안 보여요', body: '렌즈를 두피에 밀착시키고\n배율을 돌려 선명하게 맞춘 뒤 다시 찍어 주세요.\n이 사진으로 계속할 수도 있어요.', action: 'reshootOrKeep' },
  server_error: { title: '분석하지 못했어요', body: '사진은 저장되어 있으니 다시 시도해 주세요.', action: 'retry' },
} as const;

const msSince = (t: number) => Date.now() - t;
const settled = (o: Observation | undefined) => o?.status === 'done' || o?.status === 'error';

/** 분석 중. 정밀 촬영이면 ids에 찍은 자리 기록이 모두 들어 있고, 한 장씩 끝날 때마다 위 자리 줄에 표시된다 */
export default function Analyzing() {
  const { id, ids: idsParam } = useLocalSearchParams<{ id: string; ids?: string }>();
  const ids = useMemo(() => (idsParam ? idsParam.split(',') : id ? [id] : []), [id, idsParam]);
  const multi = ids.length > 1;
  const [map, setMap] = useState<Record<string, Observation>>({});
  const [timedOut, setTimedOut] = useState(false);
  const [startedAt] = useState(() => Date.now());
  // 다시 시도 직후엔 저장된 옛 'error'를 읽을 수 있어 잠깐 직접 읽기 결과를 무시한다
  const pollPausedUntil = useRef(0);
  const [uri, setUri] = useState<string | null>(null);
  const [bar] = useState(() => new Animated.Value(0));
  const width = useStageWidth();

  useEffect(() => {
    if (!ids.length) return;
    const put = (o: Observation) => setMap((cur) => ({ ...cur, [o.id]: o }));
    const offs = ids.map((x) => backend.subscribeObservation(x, put));
    // 구독을 건 뒤에 현재 상태를 읽어야 그 사이 끝난 분석을 놓치지 않는다
    ids.forEach((x) => backend.getObservation(x).then((o) => o && put(o), () => {}));
    const t = setTimeout(() => setTimedOut(true), TIMEOUT_MS + (ids.length - 1) * TIMEOUT_MORE_MS);
    const poll = setInterval(() => {
      if (Date.now() < pollPausedUntil.current) return;
      ids.forEach((x) => backend.getObservation(x).then((o) => {
        // 끝난 상태만 반영한다 (같은 상태면 그대로 둬서 다시 그리지 않음)
        if (o && settled(o)) setMap((cur) => (cur[x]?.status === o.status ? cur : { ...cur, [x]: o }));
      }, () => {}));
    }, POLL_MS);
    return () => {
      offs.forEach((off) => off());
      clearTimeout(t);
      clearInterval(poll);
    };
  }, [ids]);

  const list = ids.map((x) => map[x]);
  const done = list.filter((o): o is Observation => o?.status === 'done');
  const errors = list.filter((o): o is Observation => o?.status === 'error');
  const count = list.filter(settled).length;
  const ended = count === ids.length;
  const finished = ended && !errors.length;
  const failed = !finished && (timedOut || (ended && errors.length > 0));
  const waiting = list.some((o) => o?.status === 'uploaded') && !done.length;

  /** 끝난 것만으로 결과 보기. 첫 촬영이면 첫 체험 v3: 유형 공개 → 고민 → 샴푸 → 궁합 (ADR 0013). 두 번째부터는 지난번과 비교하는 영수증 */
  const open = useCallback(async (o: Observation) => {
    // 그 자리만 처음 찍었을 수 있어, 지난 촬영이 정말 없는지 본다
    const first = !o.prev_observation_id && (await backend.listObservations(5).catch(() => [])).filter((x) => x.status === 'done').length < 2;
    router.replace({ pathname: first ? '/onboarding/result/[id]' : '/receipt/[id]', params: { id: o.id } });
  }, []);

  const main = done[0];
  const tracked = useRef(false);
  useEffect(() => {
    if (!finished || !main) return;
    if (!tracked.current) backend.track('analysis_done', { ms: msSince(startedAt), spots: ids.length });
    tracked.current = true;
    const t = setTimeout(() => open(main), DONE_PAUSE_MS);
    return () => clearTimeout(t);
  }, [finished, main, open, startedAt, ids.length]);
  const codes = errors.map((o) => o.error_code).join(',');
  useEffect(() => {
    if (codes) backend.track('analysis_error', { code: codes });
  }, [codes]);
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setTimedOut(true), NOT_STARTED_MS + (ids.length - 1) * NOT_STARTED_MS);
    return () => clearTimeout(t);
  }, [waiting, ids.length]);

  useEffect(() => {
    if (failed) return;
    const n = Math.max(1, ids.length);
    Animated.timing(bar, finished
      ? { toValue: 1, duration: 450, useNativeDriver: true }
      : { toValue: (count + 0.9) / n, duration: BAR_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [failed, finished, bar, count, ids.length]);

  // 지금 분석하는 자리 (끝났거나 실패했으면 실패한 자리, 없으면 첫 자리) 사진
  const now = list.findIndex((o) => !settled(o));
  const shown = (failed ? errors[0] : list[now]) ?? list[0];
  const path = shown?.image_path;
  useEffect(() => {
    let alive = true;
    if (path) backend.imageUrl(path).then((u) => { if (alive) setUri(u); }, () => {});
    return () => { alive = false; };
  }, [path]);
  const copy = errors.length && !timedOut ? ERROR_COPY[errors[0].error_code ?? 'server_error'] : failed ? ERROR_COPY.server_error : null;
  // 일부만 안 된 정밀 촬영: 나머지로 결과를 볼 수 있다
  const partial = failed && multi && done.length > 0;
  const bad = list.flatMap((o, i) => (o?.status === 'done' ? [] : [{ id: ids[i], o }]));
  const spots = SPOTS.filter((sp) => list.some((o) => o?.site === sp.key));

  // 다시 찍은 기록도 해보기 기간이면 자동으로 그 해보기에 들어간다 (ADR 0011)
  const reshoot = () => router.replace({ pathname: '/capture/camera', params: { mode: multi ? 'full' : 'quick' } });

  async function retry(opts?: { keepAnyway?: boolean }) {
    setTimedOut(false);
    bar.setValue(0);
    pollPausedUntil.current = Date.now() + 5_000;
    setMap((cur) => ({ ...cur, ...Object.fromEntries(bad.filter((b) => b.o).map((b) => [b.id, { ...b.o!, status: 'processing' as const }])) }));
    if (opts?.keepAnyway) backend.track('analysis_keep_anyway');
    await Promise.all(bad.map((b) => backend.retryAnalysis(b.id, opts))).catch(() => setTimedOut(true));
  }

  const barW = Math.min(width - 64, 320);
  const badNames = bad.map((b) => SPOTS.find((sp) => sp.key === b.o?.site)?.name).filter(Boolean);
  const notScalp = errors[0]?.error_code === 'not_scalp' && !timedOut;
  return (
    <Stage scroll={false} top={failed ? <TopBar onBack={goHome} /> : <View style={{ height: 48 }} />}
      background={<><Gradient colors={soft.stage} /><View style={s.floor} /></>}
      footer={partial ? (
        <>
          <Button label="나머지 결과 보기" onPress={() => open(done[0])} />
          <TextButton label={notScalp ? '이 사진도 넣어서 보기' : '다시 시도'} onPress={() => retry(notScalp ? { keepAnyway: true } : undefined)} />
        </>
      ) : failed && copy ? (
        <>
          {copy.action === 'retry' ? <Button label="다시 시도" onPress={() => retry()} /> : <Button label="다시 찍기" onPress={reshoot} />}
          {copy.action === 'reshootOrKeep' && <TextButton label="이 사진으로 보기" onPress={() => retry({ keepAnyway: true })} />}
        </>
      ) : undefined}>
      {partial ? <Title sub={notScalp ? '사진에서 두피가 잘 안 보여요.' : '사진은 저장되어 있어요.'}>{`${josa(badNames.length > 2 || !badNames.length ? placesWord(bad.length) : badNames.join('·'), '은', '는')}\n분석하지 못했어요`}</Title>
        : failed && copy ? <Title sub={copy.body}>{copy.title}</Title> : <Title>{'내 두피를\n살펴보는 중'}</Title>}
      {multi && !failed && spots.length > 1 && <SpotStrip current={now < 0 ? spots.length : now} spots={spots} analyzing />}
      <View style={{ alignItems: 'center', gap: 22 }}>
        <PhotoFrame uri={uri} width={multi && !failed ? barW * 0.86 : barW} />
        {!failed && (
          <View style={[s.track, { width: barW }]} accessibilityRole="progressbar" accessibilityLabel={multi ? `${ids.length}곳 중 ${count}곳 분석 끝` : '분석 중'}>
            <Animated.View style={[s.fill, { transformOrigin: ['0%', '50%', 0], transform: [{ scaleX: bar }] }]} />
          </View>
        )}
      </View>
      <View style={s.char}><Doppel width={Math.min(width * 0.62, multi && !failed ? 190 : 236)} blank expr={failed ? 'worry' : 'up'} shadow={0.36} /></View>
    </Stage>
  );
}

const s = StyleSheet.create({
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '15%', backgroundColor: soft.stageFloor },
  track: { height: 8, borderRadius: 4, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  fill: { ...StyleSheet.absoluteFill, borderRadius: 4, backgroundColor: soft.violet },
  char: { flex: 1, minHeight: 100, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 24, overflow: 'hidden' },
});
