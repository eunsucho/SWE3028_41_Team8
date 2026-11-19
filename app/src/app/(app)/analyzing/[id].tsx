import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, NavBar, Screen, Text } from '@/components/ui';
import { backend, type Observation } from '@/data';
import { Character } from '@/components/Art';
import { color, palette, radius, space } from '@/theme/tokens';

// 서버가 오래 답이 없으면 무한 대기 대신 다시 시도를 보여준다
const TIMEOUT_MS = 60_000;
// 서버가 요청을 아예 못 받았으면(상태가 계속 uploaded) 더 빨리 알려준다
const NOT_STARTED_MS = 15_000;

const ERROR_COPY = {
  quality_low: { title: '사진이 흐리거나 어두워요', body: '렌즈를 두피에 밀착하고 조명을 켠 뒤 다시 찍어 주세요.', action: 'reshoot' },
  not_scalp: { title: '두피 사진이 아닌 것 같아요', body: '현미경 렌즈를 정수리 두피에 대고 다시 찍어 주세요.', action: 'reshoot' },
  server_error: { title: '분석하지 못했어요', body: '잠시 문제가 생겼어요. 사진은 저장돼 있으니 다시 시도해 주세요.', action: 'retry' },
} as const;

export default function Analyzing() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [obs, setObs] = useState<Observation | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [startedAt] = useState(() => Date.now());

  useEffect(() => {
    if (!id) return;
    const off = backend.subscribeObservation(id, setObs);
    // 구독을 건 뒤에 현재 상태를 읽어야 그 사이 끝난 분석을 놓치지 않는다
    backend.getObservation(id).then((o) => o && setObs(o));
    const t = setTimeout(() => setTimedOut(true), TIMEOUT_MS);
    return () => {
      off();
      clearTimeout(t);
    };
  }, [id]);

  useEffect(() => {
    if (obs?.status === 'done') {
      backend.track('analysis_done', { ms: Date.now() - startedAt });
      router.replace(`/report/${obs.id}`);
    }
    if (obs?.status === 'error') backend.track('analysis_error', { code: obs.error_code });
    if (obs?.status !== 'uploaded') return;
    const t = setTimeout(() => setTimedOut(true), NOT_STARTED_MS);
    return () => clearTimeout(t);
  }, [obs?.status, obs?.id, obs?.error_code, startedAt]);

  const failed = obs?.status === 'error' || timedOut;
  const copy = obs?.status === 'error' ? ERROR_COPY[obs.error_code ?? 'server_error'] : timedOut ? ERROR_COPY.server_error : null;

  // 다시 찍을 때 실험·기준 사진 정보를 잃지 않도록
  async function reshoot() {
    const experimentId = obs?.experiment_id;
    if (!experimentId) return router.replace('/capture/camera');
    const detail = await backend.getExperimentDetail(experimentId).catch(() => null);
    const baseline = detail?.baselineIds.includes(obs!.id) ? '1' : undefined;
    router.replace({ pathname: '/capture/camera', params: baseline ? { experimentId, baseline } : { experimentId } });
  }

  async function retry() {
    if (!id) return;
    setTimedOut(false);
    setObs((o) => (o ? { ...o, status: 'processing' } : o));
    await backend.retryAnalysis(id).catch(() => setTimedOut(true));
  }

  return (
    <Screen
      scroll={false}
      header={<NavBar leading="close" onLeading={() => router.replace('/')} />}
      footer={failed && copy ? (
        copy.action === 'reshoot'
          ? <Button label="다시 찍기" icon="camera" onPress={reshoot} />
          : <Button label="다시 시도" onPress={retry} />
      ) : undefined}>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.md }}>
        <View style={st.hero}>
          <Character type="normal" size={180} />
        </View>
        {failed && copy ? (
          <>
            <Text variant="title1">{copy.title}</Text>
            <Text color={color.text.secondary}>{copy.body}</Text>
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <ActivityIndicator color={palette.violet} />
              <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }}>보통 10초 안에 끝나요</Text>
            </View>
            <Text variant="title1">{'두피를 살펴보고\n있어요'}</Text>
            <Text color={color.text.secondary}>기름기·붉은기·각질·비듬·뾰루지를 살피고, 지난 기록과 비교하고 있어요.</Text>
          </>
        )}
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', backgroundColor: palette.lavender, borderRadius: radius.xl, paddingTop: space.xl, overflow: 'hidden' },
});
