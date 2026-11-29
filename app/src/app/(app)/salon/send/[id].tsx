import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Image, Linking, Platform, Pressable, Share, StyleSheet, TextInput, View } from 'react-native';

import { Character } from '@/components/Art';
import { Icon } from '@/components/Icon';
import { Button, Notice, Screen, Text } from '@/components/ui';
import { backend, type Observation, type SalonClientRow } from '@/data';
import { WEB_URL } from '@/data/config';
import type { SharedVisit } from '@/data/sharedReport';
import { formatPhone, isValidPhone, nextVisitOn, normalizePhone, sendErrorText, shareMessage, shareUrl, symptomRows, VISIT_WEEKS, weeksChipLabel } from '@/domain/salonSend';
import { summarizeShared } from '@/domain/sharedReport';
import { clearPendingClient, pendingClient } from '@/state/salonVisit';
import { useSession } from '@/state/session';
import { color, palette, radius, space, type } from '@/theme/tokens';

/** 웹에서 앱을 열었으면 지금 주소, 아니면 배포한 웹 주소 */
const LINK_BASE = Platform.OS === 'web' && typeof window !== 'undefined' && !process.env.EXPO_PUBLIC_WEB_URL ? window.location.origin : WEB_URL;

const md = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
};
const asVisit = (o: Observation): SharedVisit => ({ id: o.id, created_at: o.created_at, washed_hours_ago: o.washed_hours_ago, result: o.result!, image_url: null });

/** 미용실 모드 S2: 찍은 뒤 결과 + 손님에게 보내기 (ADR 0014, Figma 18번 S2) */
export default function SalonSend() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useSession();
  const [obs, setObs] = useState<Observation | null>(null);
  const [clients, setClients] = useState<SalonClientRow[]>([]);
  const [phone, setPhone] = useState(() => pendingClient()?.phone ?? '');
  const [name, setName] = useState(() => pendingClient()?.name ?? '');
  const [visits, setVisits] = useState<Observation[]>([]);
  const [note, setNote] = useState('');
  const [weeks, setWeeks] = useState<number>(3);
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ url: string; message: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const today = useMemo(() => new Date(), []);

  // 기록 + 내 손님 목록. 이미 손님에게 묶인 기록이면(다시 보내기) 그 손님 번호·이름을 채운다
  useEffect(() => {
    if (!id) return;
    let alive = true;
    Promise.all([backend.getObservation(id), backend.listSalonClients().catch(() => [] as SalonClientRow[])]).then(([o, cs]) => {
      if (!alive) return;
      setObs(o);
      setClients(cs);
      const c = o?.client_id ? cs.find((x) => x.id === o.client_id) : null;
      if (c) {
        setPhone((p) => p || c.phone);
        setName((n) => n || c.name || '');
      }
    }).catch(() => {});
    return () => {
      alive = false;
    };
  }, [id]);

  const digits = normalizePhone(phone);
  const phoneOk = isValidPhone(digits);
  // 적은 번호가 단골이면 그 손님 (지난 방문과 비교)
  const client = phoneOk ? clients.find((c) => c.phone === digits) ?? null : null;
  const clientId = client?.id ?? null;

  function changePhone(t: string) {
    const d = normalizePhone(t);
    setPhone(d);
    const c = isValidPhone(d) ? clients.find((x) => x.phone === d) : null;
    if (c?.name) setName((n) => n || c.name || '');
  }

  useEffect(() => {
    let alive = true;
    if (!clientId) return;
    backend.getSalonClient(clientId).then((d) => alive && setVisits(d?.observations ?? [])).catch(() => {});
    return () => {
      alive = false;
    };
  }, [clientId]);

  const r = obs?.result;
  if (!obs || !r) return <Screen><Text color={color.text.secondary}>불러오는 중…</Text></Screen>;

  // 손님 화면(S3)과 같은 계산: 이 손님의 앞선 방문 + 오늘
  const before = clientId ? visits.filter((v) => v.client_id === clientId && v.id !== obs.id && v.created_at < obs.created_at && v.result) : [];
  const sm = summarizeShared({ salon_name: '', designer_name: null, designer_note: null, next_visit_on: null, booking_url: null, expires_at: '', visits: [...before, obs].map(asVisit) });
  const rows = symptomRows(sm.firstDeg, sm.deg);
  const visitNo = before.length + 1;

  const salon = profile?.salon_name?.trim() || '';
  const designer = profile?.designer_name?.trim() || null;
  const canSend = phoneOk && consent && Boolean(salon) && !sending;
  const who = name.trim() ? `${name.trim()} 님` : phoneOk && !client ? '새 손님' : '손님';

  async function send() {
    if (!canSend) return;
    setSending(true);
    setError(null);
    try {
      const token = await backend.sendSalonReport({
        observationId: obs!.id, phone: digits, name: name.trim() || null, note: note.trim() || null, nextVisitOn: nextVisitOn(today, weeks),
      });
      const url = shareUrl(LINK_BASE, token);
      setSent({ url, message: shareMessage({ salon, designer, clientName: name, hasNote: Boolean(note.trim()), url }) });
      clearPendingClient();
      backend.track('salon_send', { visit: visitNo, note: Boolean(note.trim()), weeks });
    } catch (e) {
      setError(sendErrorText(e instanceof Error ? e.message : ''));
    } finally {
      setSending(false);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (sent) {
    return (
      <Screen footer={
        <>
          <Button label="손님에게 보내기 (카톡·문자)" onPress={() => Share.share({ message: sent.message }).catch(() => {})} />
          <Button variant="ghost" label="손님 목록으로" onPress={() => router.replace('/salon')} />
        </>
      }>
        <View style={{ alignItems: 'center', gap: space.sm, marginTop: space.xl }}>
          <Character type={r.scalp_type} size={110} />
          <Text variant="title1" style={{ textAlign: 'center' }}>리포트 링크를 만들었어요</Text>
          <Text style={{ textAlign: 'center' }}>{`${formatPhone(digits)}로 아래 글을 보내 주세요.`}</Text>
        </View>
        <View style={[s.box, { backgroundColor: color.bg.subtle }]}>
          <Text selectable>{sent.message}</Text>
        </View>
        {Platform.OS === 'web' && (
          <Button variant="secondary" label={copied ? '복사했어요' : '글 복사하기'} onPress={() => copy(sent.message)} />
        )}
        <Button variant="ghost" label="손님 화면 미리 보기" onPress={() => Linking.openURL(sent.url)} />
      </Screen>
    );
  }

  return (
    <Screen footer={
      <>
        {error && <Text variant="caption" color={color.text.danger} style={{ textAlign: 'center' }}>{error}</Text>}
        <Button label={phoneOk ? `${formatPhone(digits)}로 보내기` : '손님 번호를 적어 주세요'} disabled={!canSend} loading={sending} onPress={send} />
      </>
    }>
      <View style={s.top}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="닫기">
          <Icon name="close" />
        </Pressable>
        <Pressable onPress={() => router.push(`/report/${obs.id}`)} hitSlop={8} accessibilityRole="button">
          <Text variant="label" color={palette.violet}>결과 자세히 ›</Text>
        </Pressable>
      </View>

      {!salon && (
        <Notice tone="warn">
          <Text variant="caption">매장 이름이 없어서 보낼 수 없어요. </Text>
          <Text variant="caption" color={palette.violet} style={{ fontWeight: '700' }} onPress={() => router.push('/salon/settings')}>매장 정보 적기 ›</Text>
        </Notice>
      )}

      <View style={s.clientRow}>
        <TextInput style={[s.input, { flex: 1.4 }]} value={formatPhone(phone)} onChangeText={changePhone}
          placeholder="010-0000-0000" placeholderTextColor={color.text.tertiary} keyboardType="phone-pad" accessibilityLabel="손님 휴대폰 번호" />
        <TextInput style={[s.input, { flex: 1 }]} value={name} onChangeText={setName} maxLength={20}
          placeholder="이름 (선택)" placeholderTextColor={color.text.tertiary} accessibilityLabel="손님 이름" />
      </View>

      <View style={{ gap: 4 }}>
        <Text variant="caption">{`${who} · 오늘 결과${visitNo > 1 ? ` · 방문 ${visitNo}번째` : ''}`}</Text>
        <Text style={s.headline}>{sm.title}</Text>
      </View>

      <View style={s.photos}>
        {sm.first && <Photo path={before[0].image_path} label={`처음 · ${md(before[0].created_at)}`} />}
        <Photo path={obs.image_path} label={`오늘 · ${md(obs.created_at)}`} />
      </View>

      <View style={[s.box, { backgroundColor: color.bg.subtle, gap: space.sm }]}>
        {rows.map((row) => (
          <View key={row.key} style={s.symRow}>
            <View style={[s.dot, { backgroundColor: row.color }]} />
            <Text variant="bodyStrong" style={{ flex: 1 }}>{row.label}</Text>
            {row.from && <Text variant="caption">{`${row.from} →`}</Text>}
            <View style={[s.verdict, { backgroundColor: row.verdict === '괜찮아요' ? color.bg.canvas : row.tone === 'worse' ? palette.pinkSubtle : palette.lavender }]}>
              <Text variant="caption" style={{ fontWeight: '600' }}>{row.verdict}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={[s.box, s.noteBox]}>
        <Text variant="caption" color={palette.violet} style={{ fontWeight: '700' }}>{designer ? `${designer} 디자이너 한 줄` : '디자이너 한 줄'}</Text>
        <TextInput style={s.note} value={note} onChangeText={setNote} multiline maxLength={300}
          placeholder="예: 약산성 샴푸 잘 맞는 것 같아요. 다음에도 정수리 같이 봐요!" placeholderTextColor={color.text.tertiary} accessibilityLabel="디자이너 한 줄" />
      </View>

      <View style={s.weeks}>
        <Text variant="label">다음 방문</Text>
        {VISIT_WEEKS.map((w) => (
          <Pressable key={w} onPress={() => setWeeks(w)} accessibilityRole="button" accessibilityState={{ selected: weeks === w }}
            style={[s.week, weeks === w && { backgroundColor: color.bg.inverse }]}>
            <Text variant="caption" color={weeks === w ? color.text.inverse : color.text.primary} style={{ fontWeight: '600' }}>
              {weeksChipLabel(today, w, weeks === w)}
            </Text>
          </Pressable>
        ))}
      </View>

      <Pressable onPress={() => setConsent(!consent)} style={s.consent} accessibilityRole="checkbox" accessibilityState={{ checked: consent }}>
        <View style={[s.check, consent && { backgroundColor: palette.violet, borderColor: palette.violet }]}>
          {consent && <Icon name="check" size={14} color="#fff" />}
        </View>
        <Text variant="caption" style={{ flex: 1 }}>손님이 두피 사진 기록과 리포트 받기에 동의했어요</Text>
      </Pressable>
    </Screen>
  );
}

function Photo({ path, label }: { path: string; label: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    backend.imageUrl(path).then((u) => alive && setSrc(u));
    return () => {
      alive = false;
    };
  }, [path]);
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <View style={s.photo}>
        {src && <Image source={{ uri: src }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityLabel={`${label} 두피 사진`} />}
      </View>
      <Text variant="caption">{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.sm },
  clientRow: { flexDirection: 'row', gap: space.xs },
  input: { ...type.body, height: 48, borderRadius: radius.md, paddingHorizontal: space.md, backgroundColor: color.bg.subtle, color: color.text.primary },
  headline: { fontSize: 26, lineHeight: 34, fontWeight: '800', letterSpacing: -0.5, color: color.text.primary },
  photos: { flexDirection: 'row', gap: space.xs },
  photo: { width: '100%', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden', backgroundColor: color.bg.muted },
  box: { borderRadius: radius.md, padding: space.md, gap: space.xs },
  symRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  dot: { width: 10, height: 10, borderRadius: 5 },
  verdict: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  noteBox: { borderWidth: 1, borderColor: palette.violetSoft },
  note: { ...type.body, fontSize: 16, lineHeight: 24, minHeight: 48, color: color.text.primary, padding: 0, textAlignVertical: 'top' },
  weeks: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  week: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full, backgroundColor: color.bg.subtle },
  consent: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  check: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, borderColor: color.border.default, alignItems: 'center', justifyContent: 'center' },
});
