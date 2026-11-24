import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { CharacterStage } from '@/components/SpotCharacter';
import { Button, Text } from '@/components/ui';
import { backend, type Observation } from '@/data';
import { washedLabel } from '@/domain/format';
import { color, palette, radius, space } from '@/theme/tokens';

// 서버가 오래 답이 없으면 무한 대기 대신 다시 시도를 보여준다
const TIMEOUT_MS = 60_000;
// 서버가 요청을 아예 못 받았으면(상태가 계속 uploaded) 더 빨리 알려준다
const NOT_STARTED_MS = 15_000;
// 실시간 알림을 놓쳐도 멈춰 있지 않게 몇 초마다 직접 읽는다.
// 폰 안 분석은 화면이 구독을 마치기 전에 끝나(실패해) 버릴 수 있다 (11/23 실기기: 실패했는데 계속 도는 화면)
const POLL_MS = 3_000;
// 기다리는 동안 머리카락 연출: 다섯 가닥 중 넷까지 이 간격으로 채우고, 결과가 오면 마지막 가닥을 채운 뒤 넘어간다
const HAIR = 5;
const HAIR_MS = 1_600;
const DONE_PAUSE_MS = 700;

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
  // 다시 시도 직후엔 저장된 옛 'error'를 읽을 수 있어 잠깐 직접 읽기 결과를 무시한다
  const pollPausedUntil = useRef(0);
  const [hair, setHair] = useState(1);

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
      const t = setTimeout(() => router.replace(`/report/${id}`), DONE_PAUSE_MS);
      return () => clearTimeout(t);
    }
    if (obs?.status === 'error') backend.track('analysis_error', { code: obs.error_code });
    if (obs?.status !== 'uploaded') return;
    const t = setTimeout(() => setTimedOut(true), NOT_STARTED_MS);
    return () => clearTimeout(t);
  }, [obs?.status, obs?.id, obs?.error_code, startedAt]);

  const failed = obs?.status === 'error' || timedOut;
  const finished = obs?.status === 'done';

  useEffect(() => {
    if (finished || failed) return;
    const t = setInterval(() => setHair((h) => Math.min(HAIR - 1, h + 1)), HAIR_MS);
    return () => clearInterval(t);
  }, [failed, finished]);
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
    pollPausedUntil.current = Date.now() + 5_000;
    setObs((o) => (o ? { ...o, status: 'processing' } : o));
    await backend.retryAnalysis(id).catch(() => setTimedOut(true));
  }

  return (
    <SafeAreaView style={st.screen} edges={['top', 'bottom']}>
      <View style={st.top}>
        <Pressable onPress={() => router.replace('/')} hitSlop={12} accessibilityRole="button" accessibilityLabel="닫기"><Icon name="close" /></Pressable>
      </View>
      <View style={st.head}>
        {failed && copy ? (
          <>
            <Text variant="title1" style={{ textAlign: 'center' }}>{copy.title}</Text>
            <Text color={color.text.secondary} style={{ textAlign: 'center' }}>{copy.body}</Text>
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <ActivityIndicator color={palette.violet} />
              <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }}>보통 10초 안에 끝나요</Text>
            </View>
            <Text variant="title1" style={{ textAlign: 'center' }}>{'두피를 살펴보고\n있어요'}</Text>
            <Text color={color.text.secondary} style={{ textAlign: 'center' }}>기름기·붉은기·각질·비듬·뾰루지를 살피고, 지난 기록과 비교하고 있어요.</Text>
          </>
        )}
      </View>

      {/* 큰 캐릭터 (로그인과 같은 구도). 기다리는 동안 머리카락이 한 가닥씩 채워진다: 연출이고, 실제 분석은 한 번에 끝난다 */}
      <CharacterStage filled={finished ? HAIR : hair} total={HAIR} label={failed ? undefined : '분석 중'}>
        {failed && copy ? (
          <View style={st.onBody}>
            {copy.action === 'reshoot'
              ? <Button label="다시 찍기" icon="camera" onPress={reshoot} />
              : <Button label="다시 시도" onPress={retry} />}
          </View>
        ) : obs ? (
          <View style={[st.onBody, { flexDirection: 'row', gap: space.xs }]}>
            <View style={st.card}>
              <Text variant="caption" color={color.text.secondary}>찍은 자리</Text>
              <Text variant="bodyStrong">정수리</Text>
            </View>
            <View style={st.card}>
              <Text variant="caption" color={color.text.secondary}>머리 감은 시간</Text>
              <Text variant="bodyStrong">{washedLabel(obs.washed_hours_ago).replace('감은 지 ', '')}</Text>
            </View>
          </View>
        ) : null}
      </CharacterStage>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.lavender },
  top: { padding: space.md },
  // 위 글씨 영역 : 캐릭터 영역 = 0.9 : 1.1, 글씨는 위 영역 가운데 (닫기 버튼 높이만큼 위로 덜 쏠리게)
  head: { flex: 0.9, alignItems: 'center', justifyContent: 'center', gap: space.xs, paddingHorizontal: space.lg, paddingBottom: space.xl },
  onBody: { paddingHorizontal: space.lg, paddingBottom: space.lg },
  card: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: radius.md, padding: space.md, gap: 2 },
});
