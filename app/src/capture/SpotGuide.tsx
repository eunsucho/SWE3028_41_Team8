// 촬영 흐름의 자리 그림들 (Figma 19쪽 "촬영 흐름 다시 (11/29)": C0 380:73 · C1 380:138 · C2 380:186).
// 머리 그림은 상세 탭 '자리별 분석'과 같은 일러스트(보라 빛 = 찍을 자리). 그림 파일은 spotArt.ts.
import { useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { Button, Pill, Screen, Text } from '@/components/ui';
import { color, palette, radius, space } from '@/theme/tokens';
import { SPOT_ART } from './spotArt';
import { SPOTS, type CaptureMode } from './spots';

const VEIL = 'rgba(122,98,232,0.18)';
const LINE = '#EAE8EE';

/** C1 맨 위 다섯 자리 줄: 찍은 자리(보라 + ✓) · 지금 찍을 자리(분홍 테두리) · 남은 자리(흐리게) */
export function SpotStrip({ current, width }: { current: number; width: number }) {
  const size = Math.min(56, Math.floor((width - 8 * (SPOTS.length - 1)) / SPOTS.length));
  return (
    <View style={st.strip}>
      {SPOTS.map((s, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <View key={s.key} style={st.stripItem} accessible
            accessibilityLabel={`${s.name}, ${done ? '찍었어요' : now ? '지금 찍을 자리' : '남은 자리'}`}>
            <View style={[st.stripTile, { width: size, height: size },
              done && { borderColor: palette.violet }, now && { borderColor: palette.pink, borderWidth: 3 }]}>
              <Image source={SPOT_ART[s.key]} style={[StyleSheet.absoluteFill, st.fill, !done && !now && { opacity: 0.35 }]} />
              {done && (
                <View style={[StyleSheet.absoluteFill, st.doneVeil]}>
                  <Text variant="title2" color="#FFFFFF">✓</Text>
                </View>
              )}
            </View>
            <Text variant="micro" color={done ? palette.violet : now ? palette.rose : color.text.secondary}
              style={now && { fontWeight: '700' }}>{s.name}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** C2 다섯 자리 그림 (3 + 2줄). mark = 'check'면 오른쪽 위에 ✓, 'number'면 찍는 순서 */
export function SpotGrid({ width, mark }: { width: number; mark: 'check' | 'number' }) {
  const gap = 8;
  const tile = Math.min(100, Math.floor((width - gap * 2) / 3));
  const item = (i: number) => {
    const s = SPOTS[i];
    return (
      <View key={s.key} style={{ width: tile, alignItems: 'center', gap: 6 }} accessible
        accessibilityLabel={mark === 'check' ? `${s.name} 찍었어요` : `${i + 1}번째 ${s.name}`}>
        <View style={[st.gridTile, { width: tile, height: tile }]}>
          <Image source={SPOT_ART[s.key]} style={[StyleSheet.absoluteFill, st.fill]} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: VEIL }]} />
          <View style={st.mark}>
            <Text variant="caption" color="#FFFFFF" style={{ fontWeight: '700' }}>{mark === 'check' ? '✓' : String(i + 1)}</Text>
          </View>
        </View>
        <Text variant="caption" color={palette.violet} style={{ fontWeight: '700' }}>{s.name}</Text>
      </View>
    );
  };
  return (
    <View style={{ gap: 40, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', gap }}>{[0, 1, 2].map(item)}</View>
      <View style={{ flexDirection: 'row', gap }}>{[3, 4].map(item)}</View>
    </View>
  );
}

const MODE_INFO: Record<CaptureMode, { title: string; button: string; lines: string[] }> = {
  full: {
    title: '정밀 촬영으로 볼 수 있는 것',
    button: '정밀 촬영 시작',
    lines: ['자리마다 두피 상태를 따로 볼 수 있어요', '이번 달 기준 기록이 돼요', '간편 촬영한 날과도 비교돼요'],
  },
  quick: {
    title: '간편 촬영으로 볼 수 있는 것',
    button: '간편 촬영 시작',
    lines: ['정수리 두피 상태를 볼 수 있어요', '1분이면 끝나요', '지난 정수리 사진과 비교돼요'],
  },
};

/**
 * C0 · 오늘 어떻게 찍을지 고르기. 촬영 화면(capture/camera.tsx)에 들어오면 먼저 나온다.
 * connected: 현미경이 꽂혀 있나 (USB를 못 쓰는 웹·iOS는 undefined → 줄을 숨긴다)
 */
export function CaptureModePicker({ connected, width, onStart }: {
  connected?: boolean; width: number; onStart: (mode: CaptureMode) => void;
}) {
  const [mode, setMode] = useState<CaptureMode>('full');
  const info = MODE_INFO[mode];
  // 카드 두 장 (사이 10). 테두리가 1↔2로 바뀌어도 그림 크기가 그대로이게 패딩으로 맞춘다
  const inner = Math.floor((width - 10) / 2) - 26;
  const half = (inner - 2) / 2;
  return (
    <Screen footer={<Button label={info.button} icon="camera" onPress={() => onStart(mode)} />}>
      <View style={{ height: space.sm }} />
      {connected !== undefined && (
        <View style={st.status}>
          <View style={[st.statusDot, { backgroundColor: connected ? palette.violet : palette.rose }]} />
          <Text variant="caption" color={connected ? palette.violet : palette.rose} style={{ fontWeight: '700' }}>
            {connected ? '현미경이 연결됐어요' : '현미경을 폰에 연결해 주세요'}
          </Text>
        </View>
      )}
      <Text variant="title1">오늘은 어떻게 찍을까요?</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <ModeCard selected={mode === 'quick'} onPress={() => setMode('quick')} title="간편 촬영" pills={['1분', '정수리 1곳']}>
          <Image source={SPOT_ART.crown} style={{ width: inner, height: inner, borderRadius: 14 }} accessibilityIgnoresInvertColors />
        </ModeCard>
        <ModeCard selected={mode === 'full'} onPress={() => setMode('full')} title="정밀 촬영" pills={['5분', '두피 5곳']} badge="추천">
          <View style={{ width: inner, height: inner, flexDirection: 'row', flexWrap: 'wrap', gap: 2 }}>
            {(['crown', 'front', 'left', 'right'] as const).map((k) => (
              <Image key={k} source={SPOT_ART[k]} style={{ width: half, height: half, borderRadius: 10 }} accessibilityIgnoresInvertColors />
            ))}
            <View style={st.more}><Text variant="micro" color="#FFFFFF" style={{ fontWeight: '700' }}>+뒤통수</Text></View>
          </View>
        </ModeCard>
      </View>
      <View style={st.info}>
        <Text variant="caption" color={palette.violet} style={{ fontWeight: '700' }}>{info.title}</Text>
        {info.lines.map((l) => (
          <View key={l} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Text variant="caption" color={palette.violet} style={{ fontWeight: '700' }}>✓</Text>
            <Text variant="label">{l}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

function ModeCard({ selected, onPress, title, pills, badge, children }: {
  selected: boolean; onPress: () => void; title: string; pills: string[]; badge?: string; children: ReactNode;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={`${title}, ${pills.join(', ')}`}
      style={[st.card, selected ? st.cardOn : st.cardOff]}>
      <View style={st.cardHead}>
        {badge ? <Pill label={badge} bg={palette.violet} fg="#FFFFFF" /> : <View />}
        <View style={[st.radio, selected && st.radioOn]} />
      </View>
      {children}
      <Text variant="headline">{title}</Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {pills.map((p) => <Pill key={p} label={p} bg="#FFFFFF" fg={color.text.primary} />)}
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  strip: { flexDirection: 'row', justifyContent: 'space-between' },
  stripItem: { alignItems: 'center', gap: 4 },
  stripTile: { borderRadius: 14, borderWidth: 1, borderColor: LINE, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  doneVeil: { backgroundColor: 'rgba(122,98,232,0.55)', alignItems: 'center', justifyContent: 'center' },
  gridTile: { borderRadius: 18, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  mark: { position: 'absolute', top: 6, right: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: palette.violet, alignItems: 'center', justifyContent: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  card: { flex: 1, gap: 8, paddingVertical: 14, borderRadius: 20 },
  cardOff: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: LINE, paddingHorizontal: 12 },
  cardOn: { backgroundColor: palette.lavender, borderWidth: 2, borderColor: palette.violet, paddingHorizontal: 11 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: color.border.default, backgroundColor: '#FFFFFF' },
  radioOn: { borderColor: palette.violet, backgroundColor: palette.violet },
  more: { position: 'absolute', right: 0, bottom: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full, backgroundColor: palette.ink },
  info: { backgroundColor: color.bg.subtle, borderRadius: radius.md, padding: 14, gap: 8 },
});
