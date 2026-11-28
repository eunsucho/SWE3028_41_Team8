import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { degreeLevel } from '@/domain/scalpDegree';
import { changeWord, SYMPTOMS, type SymptomScores } from '@/domain/symptoms';
import { color, palette } from '@/theme/tokens';

/**
 * 결과 화면 증상 다섯 가지 (2026-11-24 결과 화면 개편, 시안 B3 → V1).
 * 막대 = 오늘 정도(0~3을 길이로), 칸 = 조금·꽤·많아요 경계, ▼ = 지난번 정도. 오른쪽은 오늘 단계, 바뀌었으면 변화 말.
 */
// 홈 막대와 같은 말 (괜찮아요·조금·꽤·많아요)
const LEVEL_WORD = ['괜찮아요', '조금', '꽤', '많아요'] as const;

export function SymptomLevels({ deg, prev }: { deg: SymptomScores; prev?: SymptomScores }) {
  return (
    <View>
      {prev && (
        <View style={st.legend}>
          <Text variant="micro" color={color.text.tertiary}>막대 오늘</Text>
          <Text variant="micro" color={color.text.tertiary}>▼ 지난번</Text>
        </View>
      )}
      {SYMPTOMS.map((sy) => {
        const v = deg[sy.key];
        if (v == null) return null;
        const p = prev?.[sy.key];
        const ch = p != null ? changeWord(p, v) : null;
        const pct = (x: number) => `${Math.max(0, Math.min(1, x / 3)) * 100}%` as const;
        return (
          <View key={sy.key} style={st.row} accessible accessibilityLabel={`${sy.label} ${LEVEL_WORD[degreeLevel(v)]}${ch && ch.tone !== 'same' ? `, 지난번보다 ${ch.word}` : ''}`}>
            <Text variant="bodyStrong" style={{ width: 52 }}>{sy.label}</Text>
            <View style={st.track}>
              {[0, 1, 2].map((i) => <View key={i} style={st.seg} />)}
              <View style={[st.fill, { width: pct(v), backgroundColor: sy.color }]} />
              {p != null && <Text style={[st.marker, { left: pct(p) }]}>▼</Text>}
            </View>
            <View style={{ width: 64, alignItems: 'flex-end' }}>
              <Text variant="label" style={{ fontWeight: '700' }}>{LEVEL_WORD[degreeLevel(v)]}</Text>
              {ch && ch.tone !== 'same' && (
                <Text variant="micro" color={ch.tone === 'better' ? palette.violet : palette.rose} style={{ fontWeight: '700' }}>{ch.word}</Text>
              )}
            </View>
          </View>
        );
      })}
      <View style={[st.row, { paddingVertical: 0 }]}>
        <View style={{ width: 52 }} />
        <View style={st.scale}>
          {LEVEL_WORD.map((w) => <Text key={w} variant="micro" color={color.text.tertiary}>{w}</Text>)}
        </View>
        <View style={{ width: 64 }} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  legend: { flexDirection: 'row', gap: 12, justifyContent: 'flex-end', marginBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  track: { flex: 1, height: 12, flexDirection: 'row', gap: 3 },
  seg: { flex: 1, borderRadius: 6, backgroundColor: color.bg.muted },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 6 },
  marker: { position: 'absolute', top: -13, marginLeft: -5, fontSize: 10, lineHeight: 12, color: '#5F5E5A' },
  scale: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' },
});
