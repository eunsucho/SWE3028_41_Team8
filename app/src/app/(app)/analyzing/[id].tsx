import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { Doppel } from '@/components/Doppel';
import { Gradient, PhotoFrame, Stage, TextButton, Title, TopBar, useStageWidth } from '@/components/onboarding/kit';
import { Button } from '@/components/ui';
import { backend, type Observation } from '@/data';
import { goHome } from '@/state/firstCapture';
import { soft } from '@/theme/tokens';

// 서버가 오래 답이 없으면 무한 대기 대신 다시 시도를 보여준다
const TIMEOUT_MS = 60_000;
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

export default function Analyzing() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [obs, setObs] = useState<Observation | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [startedAt] = useState(() => Date.now());
  // 다시 시도 직후엔 저장된 옛 'error'를 읽을 수 있어 잠깐 직접 읽기 결과를 무시한다
  const pollPausedUntil = useRef(0);
  const [uri, setUri] = useState<string | null>(null);
  const [bar] = useState(() => new Animated.Value(0));
  const width = useStageWidth();

  useEffect(() => {
    if (!id) return;
    const off = backend.subscribeObservation(id, setObs);
    // 구독을 건 뒤에 현재 상태를 읽어야 그 사이 끝난 분석을 놓치지 않는다
    backend.getObservation(id).then((o) => o && setObs(o));
    const t = setTimeout(() => setTimedOut(true), TIMEOUT_MS);
    const poll = setInterval(() => {
      if (Date.now() < pollPausedUntil.current) return;
      backend.getObservation(id).then((o) => {
        // 끝난 상태만 반영한다 (같은 상태면 그대로 둬서 다시 그리지 않음)
        if (o && (o.status === 'done' || o.status === 'error')) setObs((cur) => (cur?.status === o.status ? cur : o));
      }, () => {});
    }, POLL_MS);
    return () => {
      off();
      clearTimeout(t);
      clearInterval(poll);
    };
  }, [id]);

  useEffect(() => {
    if (obs?.status === 'done') {
      backend.track('analysis_done', { ms: Date.now() - startedAt });
      const id = obs.id;
      // 첫 기록(직전 기록 없음, 해보기 밖)이면 첫 체험 v3: 유형 공개 → 고민 → 샴푸 → 궁합 (ADR 0013). 두 번째부터는 지난번과 비교하는 영수증
      const first = !obs.prev_observation_id && !obs.experiment_id;
      const t = setTimeout(() => router.replace({ pathname: first ? '/onboarding/result/[id]' : '/receipt/[id]', params: { id } }), DONE_PAUSE_MS);
      return () => clearTimeout(t);
    }
    if (obs?.status === 'error') backend.track('analysis_error', { code: obs.error_code });
    if (obs?.status !== 'uploaded') return;
    const t = setTimeout(() => setTimedOut(true), NOT_STARTED_MS);
    return () => clearTimeout(t);
  }, [obs?.status, obs?.id, obs?.error_code, obs?.prev_observation_id, obs?.experiment_id, startedAt]);

  const failed = obs?.status === 'error' || timedOut;
  const finished = obs?.status === 'done';

  useEffect(() => {
    if (failed) return;
    Animated.timing(bar, finished
      ? { toValue: 1, duration: 450, useNativeDriver: true }
      : { toValue: 0.9, duration: BAR_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [failed, finished, bar]);

  const path = obs?.image_path;
  useEffect(() => {
    if (path) backend.imageUrl(path).then(setUri, () => {});
  }, [path]);
  const copy = obs?.status === 'error' ? ERROR_COPY[obs.error_code ?? 'server_error'] : timedOut ? ERROR_COPY.server_error : null;

  // 다시 찍은 기록도 해보기 기간이면 자동으로 그 해보기에 들어간다 (ADR 0011)
  const reshoot = () => router.replace({ pathname: '/capture/camera', params: { mode: 'quick' } });

  async function retry(opts?: { keepAnyway?: boolean }) {
    if (!id) return;
    setTimedOut(false);
    bar.setValue(0);
    pollPausedUntil.current = Date.now() + 5_000;
    setObs((o) => (o ? { ...o, status: 'processing' } : o));
    if (opts?.keepAnyway) backend.track('analysis_keep_anyway');
    await backend.retryAnalysis(id, opts).catch(() => setTimedOut(true));
  }

  const barW = Math.min(width - 64, 320);
  return (
    <Stage scroll={false} top={failed ? <TopBar onBack={goHome} /> : <View style={{ height: 48 }} />}
      background={<><Gradient colors={soft.stage} /><View style={s.floor} /></>}
      footer={failed && copy ? (
        <>
          {copy.action === 'retry' ? <Button label="다시 시도" onPress={() => retry()} /> : <Button label="다시 찍기" onPress={reshoot} />}
          {copy.action === 'reshootOrKeep' && <TextButton label="이 사진으로 보기" onPress={() => retry({ keepAnyway: true })} />}
        </>
      ) : undefined}>
      {failed && copy ? <Title sub={copy.body}>{copy.title}</Title> : <Title>{'내 두피를\n살펴보는 중'}</Title>}
      <View style={{ alignItems: 'center', gap: 22 }}>
        <PhotoFrame uri={uri} width={barW} />
        {!failed && (
          <View style={[s.track, { width: barW }]} accessibilityRole="progressbar" accessibilityLabel="분석 중">
            <Animated.View style={[s.fill, { transformOrigin: ['0%', '50%', 0], transform: [{ scaleX: bar }] }]} />
          </View>
        )}
      </View>
      <View style={s.char}><Doppel width={Math.min(width * 0.62, 236)} blank expr={failed ? 'worry' : 'up'} shadow={0.36} /></View>
    </Stage>
  );
}

const s = StyleSheet.create({
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '15%', backgroundColor: soft.stageFloor },
  track: { height: 8, borderRadius: 4, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  fill: { ...StyleSheet.absoluteFill, borderRadius: 4, backgroundColor: soft.violet },
  char: { flex: 1, minHeight: 100, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 24, overflow: 'hidden' },
});
