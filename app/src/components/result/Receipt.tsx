import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line as SvgLine, Path, Polygon } from 'react-native-svg';

import { Doppel, type Expression } from '@/components/Doppel';
import { COLOR_OF, HAIR_OF } from '@/components/doppel/shapes';
import { useReduceMotion } from '@/components/FriendCharacter';
import { Gradient } from '@/components/onboarding/kit';
import { Button, Text } from '@/components/ui';
import type { ReceiptRow } from '@/domain/receipt';
import type { ScalpType } from '@/domain/scalpType';
import { SCORE_MAX, SCORE_MIN } from '@/domain/symptoms';
import { palette, soft } from '@/theme/tokens';

export type ReceiptPhoto = { uri: string | null; date: string };

// 360×756 그림판 (Figma 28번에서 위쪽 상태 줄 24를 뺀 크기). 화면에 맞춰 k배로 그린다
const W = 360;
const H = 756;
const FLOOR = 202; // 두플갱어 바닥 = 카운터 윗면
const SLOT = 220; // 영수증이 나오는 틈
const PAPER_W = 284;
const PAPER_H = 558;
const PAPER_X = (W - PAPER_W) / 2;
const PAPER_TOP = 114; // 다 나온 뒤 종이 윗변
const SIT = 136; // 그때 두플갱어 바닥
const BODY = 196;
const SHRINK = 150 / BODY;
const TEETH = 24;
const HEX_TOP = 108;
const HEX_H = 282;
const HEX_Y = 252 - HEX_TOP;
const R = 86;
const ZOOM = 1.75;
const PHOTO = 117;

// 0 사진이 틈으로 → 1 생각 → 2 드르륵 → 3 펼치기·두근두근 → 4부터 증상을 하나씩
const INTRO = 4;
const INTRO_MS = [1200, 1100, 2150, 2000];
const TURN = { changed: 850, same: 700 };
const DWELL = { changed: 2500, same: 850, lastChanged: 3100, lastSame: 1600 };
const MORPH_MS = 800;
const BETTER = { fill: soft.violet, text: '#4B35B5', bg: '#E6E0FD' };
const WORSE = { fill: '#FF5C86', text: '#A3274E', bg: '#FFE1E9' };
const toneOf = (r: ReceiptRow) => (r.change === 'improved' ? BETTER : WORSE);

const radius = (score: number) => R * (0.16 + (0.84 * (Math.max(SCORE_MIN, score) - SCORE_MIN)) / (SCORE_MAX - SCORE_MIN));
const at = (i: number, n: number, r: number) => {
  const a = ((-90 + (360 / n) * i) * Math.PI) / 180;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
};
const poly = (rs: number[]) => rs.map((r, i) => { const p = at(i, rs.length, r); return `${p.x.toFixed(2)},${p.y.toFixed(2)}`; }).join(' ');
const PAPER = (() => {
  const z = PAPER_W / TEETH;
  const top = Array.from({ length: TEETH }, (_, i) => `L${(i + 0.5) * z} 0 L${(i + 1) * z} 7`).join(' ');
  const bottom = Array.from({ length: TEETH }, (_, i) => `L${PAPER_W - (i + 0.5) * z} ${PAPER_H} L${PAPER_W - (i + 1) * z} ${PAPER_H - 7}`).join(' ');
  return `M0 7 ${top} L${PAPER_W} ${PAPER_H - 7} ${bottom}Z`;
})();

const to = (x: Animated.Value, toValue: number, duration: number, easing = Easing.inOut(Easing.cubic)) => Animated.timing(x, { toValue, duration, easing, useNativeDriver: true });
const wave = (x: Animated.Value, times: number, ms: number) => Animated.sequence(
  Array.from({ length: times }, () => Animated.sequence([to(x, 1, ms, Easing.out(Easing.quad)), to(x, 0, ms, Easing.in(Easing.quad))])),
);

/** 육각형 (돌리고 키우는 일은 바깥에서 한다). values = 지금 그릴 점수, on = 말하고 있는 꼭짓점 */
function Shape({ rows, values, on, told, size }: { rows: ReceiptRow[]; values: number[]; on: number | null; told: (i: number) => boolean; size: number }) {
  const n = rows.length;
  const now = values.map(radius);
  const before = rows.map((r) => radius(r.before));
  const ring = (score: number) => poly(rows.map(() => radius(score)));
  const changed = rows.map((r, i) => r.change !== 'same' && told(i));
  return (
    <Svg width={size} height={size} viewBox="-108 -108 216 216">
      <Polygon points={ring(100)} fill="#EFEBFC" />
      <Polygon points={ring(90)} fill="#F8F6FD" />
      {[70, 50].map((v) => <Polygon key={v} points={ring(v)} fill="none" stroke="#E1DBF3" />)}
      {rows.map((r, i) => { const p = at(i, n, R); return <SvgLine key={r.key} x1={0} y1={0} x2={p.x} y2={p.y} stroke="#E1DBF3" />; })}
      <Polygon points={poly(now)} fill={soft.violet} fillOpacity={0.2} stroke={soft.violet} strokeWidth={2.2} strokeLinejoin="round" />
      {rows.map((r, i) => {
        if (!changed[i]) return null;
        const prev = (i + n - 1) % n;
        const next = (i + 1) % n;
        const pts = [at(prev, n, now[prev]), at(i, n, now[i]), at(next, n, now[next]), at(i, n, before[i])];
        return <Polygon key={r.key} points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill={toneOf(r).fill} fillOpacity={0.5} />;
      })}
      <Polygon points={poly(before)} fill="none" stroke={palette.ink} strokeWidth={1.5} strokeDasharray="1 4.5" strokeLinecap="round" strokeLinejoin="round" />
      {rows.map((r, i) => {
        if (!changed[i]) return null;
        const a = at(i, n, before[i]);
        const b = at(i, n, now[i]);
        return <SvgLine key={r.key} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={toneOf(r).fill} strokeWidth={5} strokeLinecap="round" />;
      })}
      {rows.map((r, i) => { const p = at(i, n, before[i]); return changed[i] && <Circle key={r.key} cx={p.x} cy={p.y} r={3.6} fill="#FFFFFF" stroke={palette.ink} strokeWidth={1.6} />; })}
      {rows.map((r, i) => { const p = at(i, n, now[i]); return on === i && <Circle key={r.key} cx={p.x} cy={p.y} r={13} fill={COLOR_OF[r.key]} fillOpacity={0.3} />; })}
      {rows.map((r, i) => { const p = at(i, n, now[i]); return <Circle key={r.key} cx={p.x} cy={p.y} r={on === i ? 6.4 : 4.6} fill={COLOR_OF[r.key]} stroke="#FFFFFF" strokeWidth={1.6} />; })}
    </Svg>
  );
}

/** 종이 머리글: 한마디 + 점수 */
function Head({ row, value, done, k }: { row: ReceiptRow | null; value: number; done: boolean; k: number }) {
  const [pop] = useState(() => new Animated.Value(done ? 1 : 0));
  useEffect(() => {
    if (done) Animated.spring(pop, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }).start();
  }, [done, pop]);
  const line = { fontSize: 20.5 * k, lineHeight: 30 * k };
  if (!row) return <View style={[s.head, { top: 46 * k }]}><Text style={[s.line, line]}>지난번과 비교해 볼게요</Text></View>;
  const changed = row.change !== 'same';
  return (
    <View style={[s.head, { top: 22 * k }]} accessible accessibilityLiveRegion="polite"
      accessibilityLabel={changed ? `${row.line}. ${row.before}점에서 ${row.now}점` : `${row.line}. ${row.now}점, ${row.grade}`}>
      <Text style={[s.line, line]}>{row.line}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * k, height: 46 * k }}>
        {!changed && !row.line.startsWith(row.label) && <Text style={[s.before, { fontSize: 17 * k, lineHeight: 28 * k }]}>{row.label}</Text>}
        {changed && <Text style={[s.before, { fontSize: 20 * k, lineHeight: 28 * k }]}>{row.before}</Text>}
        {changed && <Svg width={18 * k} height={12 * k} viewBox="0 0 18 12"><Path d="M1 6 H16 M11 1 L16 6 L11 11" stroke={palette.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>}
        <Text style={[s.score, { fontSize: 30 * k, lineHeight: 42 * k }]}>{`${value}점`}</Text>
        {changed ? (
          <Animated.View style={[s.pill, { backgroundColor: toneOf(row).bg, paddingHorizontal: 11 * k, opacity: pop, transform: [{ scale: pop }] }]}>
            <Text style={{ fontSize: 17 * k, lineHeight: 29 * k, fontWeight: '800', color: toneOf(row).text }}>{row.delta}</Text>
          </Animated.View>
        ) : (
          <View style={[s.pill, { backgroundColor: '#EEEAFB', paddingHorizontal: 11 * k }]}>
            <Text style={{ fontSize: 13 * k, lineHeight: 26 * k, fontWeight: '700', color: palette.ink }}>{row.grade}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

/** 자르지 않은 4:3 사진 + 날짜 */
function Photo({ photo, label, today, k }: { photo: ReceiptPhoto; label: string; today?: boolean; k: number }) {
  return (
    <View style={{ width: PHOTO * k, alignItems: 'center' }}>
      <View style={[s.pill, { backgroundColor: today ? soft.violet : '#E6E0FD', paddingHorizontal: 11 * k, marginBottom: 5 * k }]}>
        <Text style={{ fontSize: 13 * k, lineHeight: 25 * k, fontWeight: '700', color: today ? '#FFFFFF' : palette.ink }}>{label}</Text>
      </View>
      <View style={{ width: PHOTO * k, height: PHOTO * 0.75 * k, borderRadius: 10 * k, overflow: 'hidden', backgroundColor: '#EDE8FD' }}>
        {photo.uri && <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} resizeMode="contain" accessibilityLabel={`${label} 두피 사진`} />}
      </View>
      <Text style={{ fontSize: 13.5 * k, lineHeight: 26 * k, fontWeight: '500', color: palette.ink }}>{photo.date}</Text>
    </View>
  );
}

/** 좋은 소식으로 끝났을 때 머리 옆의 짧은 선 네 개 */
function Sparks({ k }: { k: number }) {
  const [a] = useState(() => new Animated.Value(0));
  useEffect(() => { to(a, 1, 300, Easing.out(Easing.cubic)).start(); }, [a]);
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 70 * k, top: -36 * k, opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }}>
      <Svg width={220 * k} height={220 * k} viewBox="-110 -110 220 220">
        {[-66, -42, 42, 66].map((deg) => {
          const x = Math.sin((deg * Math.PI) / 180);
          const y = -Math.cos((deg * Math.PI) / 180);
          return <SvgLine key={deg} x1={x * 84} y1={y * 84 + 10} x2={x * 101} y2={y * 101 + 10} stroke="#FFFFFF" strokeWidth={4.6} strokeLinecap="round" />;
        })}
      </Svg>
    </Animated.View>
  );
}

/**
 * 두 번째 촬영부터의 결과 (12/4, Figma 28번): 찍은 사진을 넣으면 두플갱어가 영수증을 뽑아 주고,
 * 육각형이 한 칸씩 돌며 지난번과 달라진 것을 하나씩 말한다. 가장 신경 쓸 증상이 마지막.
 * 저절로 넘어가고, 누르면 바로 다음. '동작 줄이기'면 다 끝난 모습만 보여 준다.
 */
export function Receipt({ rows, type, greasy, before, today, onMore }: {
  rows: ReceiptRow[]; type: ScalpType; greasy: boolean; before: ReceiptPhoto; today: ReceiptPhoto; onMore: () => void;
}) {
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const n = rows.length;
  const last = INTRO + n - 1;
  const top = Math.max(insets.top, 20);
  const bottom = Math.max(insets.bottom, 12);
  const k = Math.min(win.width / W, (win.height - top - bottom) / H, 1.25);
  const left = (win.width - W * k) / 2;

  const [played, setPlayed] = useState(0);
  // 지금 증상의 점수가 지난번에서 오늘로 옮겨 간 정도 0~1
  const [moved, setMoved] = useState(0);
  const [finished, setFinished] = useState(false);
  const [hop, setHop] = useState(0);
  const [shake, setShake] = useState(0);
  const step = reduce ? last : played;
  const ended = reduce === true || finished;
  const morph = ended ? 1 : moved;
  const open = step >= INTRO - 1;
  const [v] = useState(() => ({
    food: new Animated.Value(0), squeeze: new Animated.Value(0), paper: new Animated.Value(0), jitter: new Animated.Value(0),
    open: new Animated.Value(0), beat: new Animated.Value(0), turn: new Animated.Value(0), zoom: new Animated.Value(0), cta: new Animated.Value(0),
  }));

  const go = (next: number) => { setMoved(0); setPlayed(next); };

  useEffect(() => {
    if (reduce == null) return;
    if (reduce) {
      v.paper.setValue(1); v.open.setValue(1); v.turn.setValue(n); v.cta.setValue(1);
      return;
    }
    if (finished) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const runs: Animated.CompositeAnimation[] = [];
    let frame = 0;
    const later = (ms: number, f: () => void) => { timers.push(setTimeout(f, ms)); };
    const run = (...a: Animated.CompositeAnimation[]) => a.forEach((x) => { runs.push(x); x.start(); });
    const next = (ms: number) => later(ms, () => { setMoved(0); setPlayed(step + 1); });

    if (step < INTRO) {
      if (step === 0) run(to(v.food, 1, 1000));
      if (step === 1) run(wave(v.squeeze, 3, 180));
      if (step === 2) {
        // 아홉 번에 나눠 드르륵
        run(Animated.sequence(Array.from({ length: 9 }, (_, i) => to(v.paper, (i + 1) / 9, 233, Easing.bezier(0.15, 0.9, 0.3, 1)))), wave(v.jitter, 22, 47), wave(v.squeeze, 9, 116));
      }
      if (step === 3) {
        v.paper.setValue(1);
        run(Animated.sequence([Animated.delay(150), to(v.open, 1, 750, Easing.out(Easing.back(1.3)))]), Animated.sequence([Animated.delay(1000), wave(v.beat, 2, 130)]));
      }
      next(INTRO_MS[step]);
    } else {
      const i = last - step;
      const changed = rows[i].change !== 'same';
      const turn = changed ? TURN.changed : TURN.same;
      const dwell = i === 0 ? (changed ? DWELL.lastChanged : DWELL.lastSame) : changed ? DWELL.changed : DWELL.same;
      // 눌러서 건너뛰어 왔으면 앞 장면이 끝난 모습부터
      for (const x of [v.squeeze, v.jitter, v.beat]) x.setValue(0);
      for (const x of [v.paper, v.open]) x.setValue(1);
      v.turn.setValue(step - INTRO);
      v.zoom.setValue(0);
      run(to(v.turn, step - INTRO + 1, turn));
      if (changed) {
        run(Animated.sequence([Animated.delay(turn - 150), to(v.zoom, 1, 650), Animated.delay(dwell - (i === 0 ? 1600 : 1100)), to(v.zoom, 0, 550)]));
        later(turn + 550, () => {
          const t0 = Date.now();
          const tick = () => {
            const u = Math.min(1, (Date.now() - t0) / MORPH_MS);
            setMoved(u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);
            if (u < 1) frame = requestAnimationFrame(tick);
          };
          tick();
        });
        later(turn + 950, () => (rows[i].change === 'improved' ? setHop((x) => x + 1) : setShake((x) => x + 1)));
      } else {
        later(turn, () => setMoved(1));
      }
      if (i > 0) next(turn + dwell);
      else later(turn + dwell, () => { setFinished(true); to(v.cta, 1, 350, Easing.out(Easing.cubic)).start(); });
    }
    return () => { timers.forEach(clearTimeout); cancelAnimationFrame(frame); runs.forEach((a) => a.stop()); };
  }, [step, finished, reduce, rows, n, last, v]);

  function skip() {
    if (ended) return;
    if (step < last) { go(Math.max(INTRO, step + 1)); return; }
    v.turn.stopAnimation();
    v.zoom.stopAnimation();
    v.turn.setValue(n);
    v.zoom.setValue(0);
    setFinished(true);
    to(v.cta, 1, 300).start();
  }

  const on = step >= INTRO ? last - step : null;
  const value = (i: number) => {
    if (on == null || i < on) return rows[i].before;
    return i > on ? rows[i].now : rows[i].before + (rows[i].now - rows[i].before) * morph;
  };
  const told = (i: number) => on != null && (i > on || (i === on && morph > 0.02));
  const row = on == null ? null : rows[on];
  const react = row && row.change !== 'same' && morph > 0.35 ? (row.change === 'improved' ? 'joy' : 'worry') : 'calm';
  const expr: Expression = step === 0 || step === 2 ? 'wow' : step === 1 ? 'scrub' : react;

  const a = useMemo(() => {
    const px = (x: number, y: number) => [x * k, y * k];
    const clamp = { extrapolate: 'clamp' as const };
    return {
      food: v.food.interpolate({ inputRange: [0, 1], outputRange: px(150, -180) }),
      paper: v.paper.interpolate({ inputRange: [0, 1], outputRange: px(-PAPER_H, 0) }),
      rise: v.open.interpolate({ inputRange: [0, 1], outputRange: px(0, PAPER_TOP - SLOT) }),
      jitter: v.jitter.interpolate({ inputRange: [0, 1], outputRange: px(0, 1.6) }),
      counter: v.open.interpolate({ inputRange: [0, 1], outputRange: px(0, 120), ...clamp }),
      fade: v.open.interpolate({ inputRange: [0, 1], outputRange: [1, 0], ...clamp }),
      show: v.open.interpolate({ inputRange: [0, 1], outputRange: [0, 1], ...clamp }),
      sit: v.open.interpolate({ inputRange: [0, 1], outputRange: px(0, SIT - FLOOR) }),
      shrink: v.open.interpolate({ inputRange: [0, 1], outputRange: [1, SHRINK] }),
      sx: Animated.add(v.squeeze.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] }), v.beat.interpolate({ inputRange: [0, 1], outputRange: [0, 0.045] })),
      sy: Animated.add(v.squeeze.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] }), v.beat.interpolate({ inputRange: [0, 1], outputRange: [0, 0.045] })),
      spin: v.turn.interpolate({ inputRange: [0, n], outputRange: ['0deg', '360deg'] }),
      back: v.turn.interpolate({ inputRange: [0, n], outputRange: ['0deg', '-360deg'] }),
      hexY: v.zoom.interpolate({ inputRange: [0, 1], outputRange: px(0, R * (ZOOM - 1) - 32) }),
      // 키웠을 때 흐려지지 않게 큰 크기로 그려 두고 줄여서 보여 준다
      hexScale: v.zoom.interpolate({ inputRange: [0, 1], outputRange: [1 / ZOOM, 1] }),
      labels: v.zoom.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 0] }),
      cta: v.cta.interpolate({ inputRange: [0, 1], outputRange: px(24, 0) }),
    };
  }, [v, k, n]);

  if (reduce == null) return <View style={{ flex: 1, backgroundColor: soft.stage[0] }} />;
  const hair = HAIR_OF[type];
  const hex = 216 * ZOOM * k;
  const body = BODY * k;
  return (
    <View style={s.screen}>
      <Gradient colors={soft.stage} />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: a.show, backgroundColor: soft.page }]}>
        <View style={{ height: top + 320 * k }}><Gradient colors={['#DCD3FC', soft.page]} /></View>
      </Animated.View>
      <Animated.View style={[s.counter, { top: top + (FLOOR - 10) * k, opacity: a.fade, transform: [{ translateY: a.counter }] }]}>
        <Gradient colors={['#B9ABF2', '#CFC5F8']} />
        <View style={{ height: 14 * k, backgroundColor: '#CFC5F8' }} />
        <View style={{ position: 'absolute', left: left + (PAPER_X - 13) * k, top: (SLOT - 9 - FLOOR + 10) * k, width: (PAPER_W + 26) * k, height: 18 * k, borderRadius: 9 * k, backgroundColor: '#2B2440' }} />
      </Animated.View>

      <View style={{ position: 'absolute', left, top, width: W * k, height: H * k }}>
        {ended && rows[0].change !== 'worsened' && <Sparks k={k} />}
        <Animated.View style={{ position: 'absolute', left: (W * k - body) / 2, bottom: (H - FLOOR) * k, transformOrigin: ['50%', '100%', 0], transform: [{ translateY: a.sit }, { scale: a.shrink }, { scaleX: a.sx }, { scaleY: a.sy }] }}>
          <Doppel width={body} expr={expr} hair={greasy ? 'droop' : hair.style} colors={hair.colors} hop={hop} shake={shake}
            snow={type === 'dandruff'} blush={type === 'sensitive' || type === 'seborrheic'} shadow={open ? 0 : 0.3} />
        </Animated.View>

        {/* 틈 아래만 보이는 자리. 다 나오면 자르지 않는다 */}
        <View style={{ position: 'absolute', left: -left, right: -left, top: SLOT * k, height: win.height, overflow: open ? 'visible' : 'hidden' }} pointerEvents="none">
          {step === 0 && (
            <Animated.View style={[s.food, { left: left + 72 * k, width: 216 * k, height: 166 * k, padding: 8 * k, borderRadius: 20 * k, transform: [{ translateY: a.food }] }]}>
              <View style={{ flex: 1, borderRadius: 14 * k, overflow: 'hidden', backgroundColor: '#EDE8FD' }}>
                {today.uri && <Image source={{ uri: today.uri }} style={StyleSheet.absoluteFill} resizeMode="contain" />}
              </View>
            </Animated.View>
          )}
          <Animated.View style={{ position: 'absolute', left: left + PAPER_X * k, top: 0, width: PAPER_W * k, height: PAPER_H * k, opacity: step < 2 ? 0 : 1, transform: [{ translateY: a.paper }, { translateY: a.rise }, { translateX: a.jitter }] }}>
            <Animated.View style={[s.paperShadow, { opacity: a.show }]} />
            <Svg width={PAPER_W * k} height={PAPER_H * k} viewBox={`0 0 ${PAPER_W} ${PAPER_H}`} style={StyleSheet.absoluteFill}><Path d={PAPER} fill="#FFFFFF" /></Svg>
            <Head key={on ?? 'start'} row={row} value={on == null ? 0 : Math.round(value(on))} done={morph >= 1} k={k} />
            <View style={{ position: 'absolute', left: 0, right: 0, top: HEX_TOP * k, height: HEX_H * k, overflow: 'hidden' }}>
              <Animated.View style={{ position: 'absolute', left: (PAPER_W / 2) * k, top: HEX_Y * k, width: 0, height: 0, transform: [{ translateY: a.hexY }, { rotate: a.spin }] }}>
                <Animated.View style={{ position: 'absolute', left: -hex / 2, top: -hex / 2, width: hex, height: hex, transform: [{ scale: a.hexScale }] }}>
                  <Shape rows={rows} values={rows.map((_, i) => value(i))} on={on} told={told} size={hex} />
                </Animated.View>
                {rows.map((r, i) => {
                  const p = at(i, n, R + 36);
                  return (
                    <Animated.View key={r.key} style={[s.label, { left: (p.x - 45) * k, top: (p.y - 18) * k, width: 90 * k, height: 36 * k, opacity: a.labels, transform: [{ rotate: a.back }] }]}>
                      <Text style={{ fontSize: 13.5 * k, lineHeight: 18 * k, fontWeight: '700', color: palette.ink }}>{r.label}</Text>
                      <Text style={{ fontSize: 13 * k, lineHeight: 17 * k, fontWeight: '500', color: palette.ink }}>
                        {`${told(i) ? r.now : r.before}점`}
                        {told(i) && r.delta && <Text style={{ fontSize: 13.5 * k, lineHeight: 17 * k, fontWeight: '800', color: toneOf(r).text }}>{` ${r.delta}`}</Text>}
                      </Text>
                    </Animated.View>
                  );
                })}
              </Animated.View>
            </View>
            <Svg width={PAPER_W * k} height={4} style={{ position: 'absolute', top: 391 * k }}>
              <SvgLine x1={18 * k} x2={(PAPER_W - 18) * k} y1={2} y2={2} stroke={palette.ink} strokeOpacity={0.4} strokeWidth={1.6} strokeDasharray="1 6" strokeLinecap="round" />
            </Svg>
            <View style={[s.photos, { top: 404 * k, gap: 10 * k }]}>
              <Photo photo={before} label="지난번" k={k} />
              <Photo photo={today} label="오늘" today k={k} />
            </View>
          </Animated.View>
        </View>
      </View>

      {ended ? (
        <Animated.View style={[s.footer, { bottom, opacity: v.cta, transform: [{ translateY: a.cta }] }]}>
          <Button label="자세히 보기" onPress={onMore} />
        </Animated.View>
      ) : (
        <Pressable style={StyleSheet.absoluteFill} onPress={skip} accessibilityRole="button" accessibilityLabel="다음" />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: soft.page, overflow: 'hidden' },
  counter: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  food: { position: 'absolute', top: 0, backgroundColor: '#FFFFFF' },
  paperShadow: { position: 'absolute', left: 3, right: 3, top: 10, bottom: 10, backgroundColor: '#FFFFFF', boxShadow: '0px 14px 30px rgba(58,42,128,0.24)' },
  head: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  line: { fontWeight: '800', letterSpacing: -0.8, color: palette.ink, textAlign: 'center' },
  before: { fontWeight: '500', letterSpacing: -0.6, color: palette.ink },
  score: { fontWeight: '800', letterSpacing: -1.2, color: palette.ink },
  pill: { borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  label: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  photos: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' },
  footer: { position: 'absolute', alignSelf: 'center', width: '100%', maxWidth: 440, paddingHorizontal: 24 },
});
