import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Platform, StyleSheet, View } from 'react-native';

import { Character } from '@/components/Art';
import { SymptomRadar } from '@/components/report/SymptomRadar';
import { Button, Screen, Text } from '@/components/ui';
import { fetchSharedReport, type SharedReport, type SharedVisit } from '@/data/sharedReport';
import { formatShortDate } from '@/domain/experiment';
import { TYPE_NAME } from '@/domain/scalpDegree';
import { focusLabel, LEVEL_SHORT, senderLine, summarizeShared } from '@/domain/sharedReport';
import { color, palette, radius, space } from '@/theme/tokens';

type State = { kind: 'loading' } | { kind: 'ok'; report: SharedReport } | { kind: 'not_found' } | { kind: 'error' };

/**
 * 손님 웹 리포트 (미용실 모드 S3, ADR 0014, Figma 18번).
 * 문자로 받은 링크(/r/<토큰>)로 로그인 없이 연다. 리포트 하나와 같은 손님의 지난 방문만 보인다.
 */
export default function SharedReportScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const [state, setState] = useState<State>({ kind: 'loading' });

  const fetchIt = useCallback(() => {
    fetchSharedReport(String(token ?? '')).then((r) =>
      setState(r.ok ? { kind: 'ok', report: r.report } : { kind: r.reason }));
  }, [token]);
  useEffect(fetchIt, [fetchIt]);
  const load = () => {
    setState({ kind: 'loading' });
    fetchIt();
  };

  return (
    <>
      <Stack.Screen options={{ title: '두피 기록 · 두피로그' }} />
      <Screen>
        <View style={s.page}>
          {state.kind === 'loading' && <View style={s.center}><ActivityIndicator color={palette.violet} /></View>}
          {state.kind === 'not_found' && (
            <View style={s.center}>
              <Text variant="title1" style={{ textAlign: 'center' }}>{'열 수 없는\n링크예요'}</Text>
              <Text style={{ textAlign: 'center' }}>기간이 지났거나 주소가 잘못됐어요. 미용실에 다시 보내 달라고 해 주세요.</Text>
            </View>
          )}
          {state.kind === 'error' && (
            <View style={s.center}>
              <Text variant="title1" style={{ textAlign: 'center' }}>{'잠깐 문제가\n생겼어요'}</Text>
              <Text style={{ textAlign: 'center' }}>인터넷 연결을 확인하고 다시 열어 주세요.</Text>
              <Button label="다시 열기" onPress={load} />
            </View>
          )}
          {state.kind === 'ok' && <Report report={state.report} />}
        </View>
      </Screen>
    </>
  );
}

function Report({ report }: { report: SharedReport }) {
  const sm = summarizeShared(report);
  const open = (url: string) => (Platform.OS === 'web' ? window.open(url, '_blank', 'noopener') : Linking.openURL(url));

  return (
    <>
      <Text variant="label" color={palette.violet} style={{ fontWeight: '700' }}>{senderLine(report)}</Text>

      <View style={s.hero}>
        <Character type={sm.type} size={88} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="label">{TYPE_NAME[sm.type]}</Text>
          <Text variant="title2" style={keepAll}>{sm.title}</Text>
        </View>
      </View>

      {sm.first ? (
        <View style={s.photos}>
          <Photo visit={sm.first} label={`처음 · ${formatShortDate(new Date(sm.first.created_at))}`} />
          <Photo visit={sm.current} label={`이번 · ${formatShortDate(new Date(sm.current.created_at))}`} />
        </View>
      ) : (
        <Photo visit={sm.current} label={formatShortDate(new Date(sm.current.created_at))} />
      )}

      {report.designer_note ? (
        <View style={s.note}>
          <Text variant="label" style={{ fontWeight: '700' }}>{report.designer_name ? `${report.designer_name} 디자이너` : report.salon_name}</Text>
          <Text style={keepAll}>{report.designer_note}</Text>
        </View>
      ) : null}

      <View style={{ gap: space.xs }}>
        <Text variant="title2">증상 다섯 가지</Text>
        <SymptomRadar deg={sm.deg} prev={sm.firstDeg ?? undefined} prevLabel="처음" />
      </View>

      {sm.history.length > 1 && (
        <View style={s.history}>
          <Text variant="headline">{`${focusLabel(sm.focus)} 변화 · 방문 ${sm.history.length}번`}</Text>
          <View style={s.chips}>
            {sm.history.map((h, i) => (
              <View key={h.id} style={{ alignItems: 'center', gap: 4 }}>
                <View style={[s.chip, i === sm.history.length - 1 && s.chipNow]}>
                  <Text variant="label" style={{ fontWeight: '700' }} color={i === sm.history.length - 1 ? '#FFFFFF' : palette.ink}>
                    {h.level == null ? '—' : LEVEL_SHORT[h.level]}
                  </Text>
                </View>
                <Text variant="micro" color={color.text.secondary}>{h.date}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {sm.nextVisit && (
        <View style={s.next}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="label" color={palette.violetPale}>다음 방문 추천</Text>
            <Text variant="title2" color="#FFFFFF">{`${sm.nextVisit} 전후`}</Text>
          </View>
          {report.booking_url ? <Button label="예약하기" variant="secondary" onPress={() => open(report.booking_url!)} /> : null}
        </View>
      )}

      <Text variant="micro" color={color.text.tertiary}>본 서비스에서 제공하는 정보는 일반적인 건강 정보이며, 의학적 진단이나 치료를 대체할 수 없습니다.</Text>
    </>
  );
}

function Photo({ visit, label }: { visit: SharedVisit; label: string }) {
  return (
    <View style={{ flex: 1, gap: 4 }}>
      {visit.image_url
        ? <Image source={{ uri: visit.image_url }} style={s.img} accessibilityLabel={`${label} 두피 사진`} />
        : <View style={[s.img, { backgroundColor: color.bg.subtle }]} />}
      <Text variant="label">{label}</Text>
    </View>
  );
}

// 웹에서 한국어가 글자 중간에서 줄바꿈되지 않게 (단어 단위)
const keepAll = (Platform.OS === 'web' ? { wordBreak: 'keep-all' } : {}) as object;

const s = StyleSheet.create({
  // 넓은 화면(PC)에서는 폰 폭으로 가운데
  page: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: space.lg },
  center: { alignItems: 'center', justifyContent: 'center', gap: space.md, paddingVertical: 120 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: palette.lavender, borderRadius: radius.xl, padding: space.md },
  photos: { flexDirection: 'row', gap: space.sm },
  img: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg },
  note: { backgroundColor: color.bg.subtle, borderRadius: radius.lg, padding: space.md, gap: 4 },
  history: { borderWidth: 1, borderColor: color.border.default, borderRadius: radius.lg, padding: space.md, gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { minWidth: 56, alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.full, backgroundColor: palette.lavender },
  chipNow: { backgroundColor: palette.violet },
  next: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: palette.ink, borderRadius: radius.lg, padding: space.md },
});
