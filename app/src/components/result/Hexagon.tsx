import Svg, { Circle, Line as SvgLine, Polygon } from 'react-native-svg';

import { COLOR_OF } from '@/components/doppel/shapes';
import type { ReceiptRow } from '@/domain/receipt';
import { SCORE_MAX, SCORE_MIN } from '@/domain/symptoms';
import { palette, soft } from '@/theme/tokens';

// 영수증과 상세가 같이 쓰는 육각형. 바깥쪽일수록(클수록) 좋은 상태다
export const HEX_R = 86;
const BETTER = { fill: soft.violet, text: '#4B35B5', bg: '#E6E0FD' };
const WORSE = { fill: '#FF5C86', text: '#A3274E', bg: '#FFE1E9' };
export const toneOf = (r: ReceiptRow) => (r.change === 'improved' ? BETTER : WORSE);

const radius = (score: number) => HEX_R * (0.16 + (0.84 * (Math.max(SCORE_MIN, score) - SCORE_MIN)) / (SCORE_MAX - SCORE_MIN));
export const hexPoint = (i: number, n: number, r: number) => {
  const a = ((-90 + (360 / n) * i) * Math.PI) / 180;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
};
const poly = (rs: number[]) => rs.map((r, i) => { const p = hexPoint(i, rs.length, r); return `${p.x.toFixed(2)},${p.y.toFixed(2)}`; }).join(' ');
export const TONE_TEXT = { better: BETTER.text, worse: WORSE.text };

/** 육각형 (돌리고 키우는 일은 바깥에서 한다). values = 지금 그릴 점수, on = 말하고 있는 꼭짓점, compare = 지난번 점선 */
export function Shape({ rows, values, on, told, compare = true, size }: { rows: ReceiptRow[]; values: number[]; on: number | null; told: (i: number) => boolean; compare?: boolean; size: number }) {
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
      {rows.map((r, i) => { const p = hexPoint(i, n, HEX_R); return <SvgLine key={r.key} x1={0} y1={0} x2={p.x} y2={p.y} stroke="#E1DBF3" />; })}
      <Polygon points={poly(now)} fill={soft.violet} fillOpacity={0.2} stroke={soft.violet} strokeWidth={2.2} strokeLinejoin="round" />
      {rows.map((r, i) => {
        if (!changed[i]) return null;
        const prev = (i + n - 1) % n;
        const next = (i + 1) % n;
        const pts = [hexPoint(prev, n, now[prev]), hexPoint(i, n, now[i]), hexPoint(next, n, now[next]), hexPoint(i, n, before[i])];
        return <Polygon key={r.key} points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill={toneOf(r).fill} fillOpacity={0.5} />;
      })}
      {compare && <Polygon points={poly(before)} fill="none" stroke={palette.ink} strokeWidth={1.5} strokeDasharray="1 4.5" strokeLinecap="round" strokeLinejoin="round" />}
      {rows.map((r, i) => {
        if (!changed[i]) return null;
        const a = hexPoint(i, n, before[i]);
        const b = hexPoint(i, n, now[i]);
        return <SvgLine key={r.key} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={toneOf(r).fill} strokeWidth={5} strokeLinecap="round" />;
      })}
      {rows.map((r, i) => { const p = hexPoint(i, n, before[i]); return changed[i] && <Circle key={r.key} cx={p.x} cy={p.y} r={3.6} fill="#FFFFFF" stroke={palette.ink} strokeWidth={1.6} />; })}
      {rows.map((r, i) => { const p = hexPoint(i, n, now[i]); return on === i && <Circle key={r.key} cx={p.x} cy={p.y} r={13} fill={COLOR_OF[r.key]} fillOpacity={0.3} />; })}
      {rows.map((r, i) => { const p = hexPoint(i, n, now[i]); return <Circle key={r.key} cx={p.x} cy={p.y} r={on === i ? 6.4 : 4.6} fill={COLOR_OF[r.key]} stroke="#FFFFFF" strokeWidth={1.6} />; })}
    </Svg>
  );
}
