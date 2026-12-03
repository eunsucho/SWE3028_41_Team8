// 두플갱어 2D 원본 (Figma 26번 "온보딩 2D 전체 (12/3)"). 전부 벡터 곡선이라 어떤 크기에서도 또렷하다.
// 좌표: 몸 너비 1420, 가운데 x=0, 정수리 y=0, 바닥 y=905.
import type { ScalpType } from '@/domain/scalpType';
import type { DisplayKey } from '@/domain/symptoms';
import { color, palette } from '@/theme/tokens';

export type Expression = 'calm' | 'hello' | 'up' | 'wow' | 'joy' | 'worry' | 'scrub' | 'wink' | 'side' | 'sulk';
export type HairStyle = 'up' | 'joy' | 'lean' | 'droop' | 'bud';
export type TuftColors = readonly [string, string, string];

export const BODY_W = 1420;
export const BODY_H = 905;

export const YELLOW = '#FFCB05';
export const VIOLET = '#6A4DE4';
export const PINK = '#FF8FB1';
export const SKY = '#6EC1F2';
/** 증상 여섯 가지 색 (12/4 확정). 유형별 머리색과 같고, 뾰루지·탈모만 안 겹치는 색으로 */
export const COLOR_OF: Record<DisplayKey, string> = { oil: YELLOW, redness: PINK, flake: VIOLET, dandruff: SKY, bump: color.severity[2], hair: palette.ink };
/** 왼쪽, 가운데, 오른쪽 */
export const MIX: TuftColors = [VIOLET, YELLOW, PINK];

/** 기름에 처진 머리 색 */
export const GREASY: TuftColors = [YELLOW, YELLOW, YELLOW];

/** 유형별 머리카락 색과 모양. 평소에는 모두 서 있다. 처진 머리(droop)는 기름기가 '집중 관리'일 때만 (12/4) */
export const HAIR_OF: Record<ScalpType, { colors: TuftColors; style: HairStyle }> = {
  oily: { colors: [YELLOW, YELLOW, YELLOW], style: 'up' },
  dry: { colors: [VIOLET, VIOLET, VIOLET], style: 'lean' },
  sensitive: { colors: [PINK, PINK, PINK], style: 'up' },
  dandruff: { colors: [SKY, SKY, SKY], style: 'up' },
  seborrheic: { colors: [YELLOW, PINK, YELLOW], style: 'up' },
  inflammatory: { colors: [PINK, SKY, PINK], style: 'joy' },
  hair_loss: { colors: MIX, style: 'bud' },
  normal: { colors: MIX, style: 'joy' },
};

const f = (v: number) => String(Math.round(v * 10) / 10);
type P = [number, number];

/** 몸: 매끈한 반원 + 아래 모서리만 둥글게 */
export const BODY = (() => {
  const a = BODY_W / 2;
  const h = BODY_H;
  const r = 92;
  const q = (x: number, y: number) => `${f(x)} ${f(y)}`;
  return `M0 0 C${q(392, 0)} ${q(a, 352)} ${q(a, h - r * 1.3)} C${q(a, h - r * 0.35)} ${q(a - r * 0.35, h)} ${q(a - r * 1.15, h)} `
    + `L${q(-a + r * 1.15, h)} C${q(-a + r * 0.35, h)} ${q(-a, h - r * 0.35)} ${q(-a, h - r * 1.3)} C${q(-a, 352)} ${q(-392, 0)} 0 0Z`;
})();

/** 점들을 지나는 부드러운 곡선 (열린 선) */
function smooth(p: P[]): string {
  const g = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))];
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const [p0, p1, p2, p3] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

/** 머리카락 한 가닥: 뿌리(x0,y0)에서 휘어(x1,y1) 끝(x2,y2)으로. 폭은 뿌리에서 끝까지 넓어지고 끝은 반원 */
function tuft([x0, y0, x1, y1, x2, y2, r0 = 46, r1 = 94]: number[]): string {
  const left: P[] = [];
  const right: P[] = [];
  const N = 8;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const u = 1 - t;
    const x = u * u * x0 + 2 * t * u * x1 + t * t * x2;
    const y = u * u * y0 + 2 * t * u * y1 + t * t * y2;
    const dx = 2 * u * (x1 - x0) + 2 * t * (x2 - x1);
    const dy = 2 * u * (y1 - y0) + 2 * t * (y2 - y1);
    const m = Math.hypot(dx, dy);
    const r = r0 + (r1 - r0) * (1 - u ** 1.7);
    left.push([x - (dy / m) * r, y + (dx / m) * r]);
    right.push([x + (dy / m) * r, y - (dx / m) * r]);
  }
  right.reverse();
  const back = smooth(right);
  return `${smooth(left)} A${r1} ${r1} 0 0 0 ${f(right[0][0])} ${f(right[0][1])} ${back.slice(back.indexOf('C'))}Z`;
}

/** 곧은 가닥 하나: 끝(위, 반지름 r1)이 y=0, 뿌리(반폭 r0)가 y=len */
export function strand(len: number, r0: number, r1: number): string {
  return tuft([0, len, 0, (len + r1) / 2, 0, r1, r0, r1]);
}

// 왼쪽, 가운데, 오른쪽. 떡진 머리(droop)는 가운데가 없고 앞머리(FRINGE)가 몸 앞으로 흘러내린다
const RAW: Record<HairStyle, (number[] | null)[]> = {
  up: [[-122, 60, -158, -96, -274, -186, 58], [0, 40, 0, -120, 0, -280], [122, 60, 158, -96, 274, -186, 58]],
  joy: [[-122, 60, -176, -98, -316, -158, 58], [0, 40, 0, -140, 0, -312], [122, 60, 176, -98, 316, -158, 58]],
  lean: [[-126, 60, -190, -60, -322, -122, 56], [-4, 40, -8, -130, -44, -282], [118, 60, 136, -96, 216, -224, 56]],
  droop: [[-150, 62, -250, -34, -396, 66, 62], null, [150, 62, 250, -34, 396, 66, 62]],
  bud: [[-118, 60, -150, -10, -186, -40, 58, 82], [0, 40, 0, -30, 0, -96, 56, 86], [118, 60, 150, -10, 186, -40, 58, 82]],
};
export const TUFTS = Object.fromEntries(
  Object.entries(RAW).map(([k, v]) => [k, v.map((t) => (t ? tuft(t) : null))]),
) as Record<HairStyle, (string | null)[]>;

export const FRINGE = 'M-128 30 C-96 -42 88 -52 128 28 C150 82 136 128 128 176 C122 226 92 244 64 238 C36 232 30 204 24 178 C18 150 2 148 -6 176 C-18 222 -30 290 -72 290 C-118 290 -122 238 -124 190 C-126 136 -152 86 -128 30Z';
export const FRINGE_SHINE = 'M-84 60 C-88 96 -86 128 -84 158';
/** 비듬성: 머리 위에 쌓인 눈 */
export const SNOW_CAP = 'M-330 92 C-250 30 -130 -14 0 -14 C130 -14 250 30 330 92 C350 130 312 160 282 140 C254 120 232 148 214 176 C194 206 150 200 140 166 C130 136 92 132 76 154 C54 184 10 180 -6 150 C-22 124 -66 128 -82 160 C-104 206 -154 200 -168 162 C-180 132 -216 124 -244 142 C-290 170 -356 136 -330 92Z';

// ───────────── 표정 ─────────────
export type Stroke = { d: string; w: number };
export type Eye = { cx: number; cy: number; rx: number; ry: number; rot: number };
export type FaceShape = {
  strokes: Stroke[];
  /** 뜬 눈. 깜빡일 때는 감은 선으로 바뀐다 */
  eyes: Eye[];
  dots?: Eye[];
  /** 벌린 입과 혀 */
  grin?: { mouth: string; tongue: string };
};

/** 끝까지 둥글게 말린 호 (감은 눈·입). up이면 위로 볼록 */
function arc(cx: number, cy: number, w: number, h: number, up = false): string {
  const s = up ? -1 : 1;
  const k = 0.31 * w;
  return `M${f(cx - w / 2)} ${f(cy - (s * h) / 2)} C${f(cx - k)} ${f(cy + s * h * 0.84)} ${f(cx + k)} ${f(cy + s * h * 0.84)} ${f(cx + w / 2)} ${f(cy - (s * h) / 2)}`;
}
function grin(y: number, w: number, h: number) {
  const a = w / 2;
  return {
    mouth: `M${-a} ${y + 14} C${-a - 2} ${y - 6} ${-a + 10} ${y - 12} ${-a + 28} ${y - 9} C${f(-w / 6)} ${y + 3} ${f(w / 6)} ${y + 3} ${a - 28} ${y - 9} C${a - 10} ${y - 12} ${a + 2} ${y - 6} ${a} ${y + 14} C${a - 10} ${f(y + h * 0.72)} ${f(w * 0.26)} ${y + h} 0 ${y + h} C${f(-w * 0.26)} ${y + h} ${-a + 10} ${f(y + h * 0.72)} ${-a} ${y + 14}Z`,
    tongue: `M${f(-w * 0.27)} ${f(y + h * 0.8)} C${f(-w * 0.2)} ${f(y + h * 0.48)} ${f(w * 0.2)} ${f(y + h * 0.48)} ${f(w * 0.27)} ${f(y + h * 0.8)} C${f(w * 0.15)} ${f(y + h * 0.97)} ${f(-w * 0.15)} ${f(y + h * 0.97)} ${f(-w * 0.27)} ${f(y + h * 0.8)}Z`,
  };
}
const eye = (cx: number, cy: number, rx: number, ry: number, rot = 0): Eye => ({ cx, cy, rx, ry, rot });
const line = (d: string, w = 40): Stroke => ({ d, w });

export const FACES: Record<Expression, FaceShape> = {
  calm: { eyes: [], strokes: [line(arc(-224, 424, 150, 58)), line(arc(224, 424, 150, 58)), line(arc(0, 528, 176, 52))] },
  hello: { eyes: [eye(-206, 400, 43, 60), eye(206, 400, 43, 60)], strokes: [line(arc(0, 500, 150, 52))] },
  up: { eyes: [eye(-196, 262, 42, 58, -4), eye(196, 262, 42, 58, 4)], strokes: [line(arc(0, 352, 104, 36), 38)] },
  wow: { eyes: [eye(-222, 384, 54, 74), eye(222, 384, 54, 74)], strokes: [], dots: [eye(0, 528, 38, 48)] },
  joy: { eyes: [], strokes: [line(arc(-232, 404, 164, 76, true), 42), line(arc(232, 404, 164, 76, true), 42)], grin: grin(462, 196, 146) },
  worry: {
    eyes: [eye(-176, 478, 42, 56), eye(250, 478, 42, 56)],
    strokes: [line('M-262 378 C-226 352 -180 342 -140 346', 36), line('M332 378 C296 352 250 342 210 346', 36), line('M-46 606 C-26 572 2 574 22 594 C42 614 72 614 96 580', 36)],
  },
  scrub: {
    eyes: [],
    strokes: [line('M-300 336 C-258 352 -206 374 -172 396 C-206 414 -258 434 -300 448'), line('M300 336 C258 352 206 374 172 396 C206 414 258 434 300 448')],
    grin: grin(478, 164, 120),
  },
  wink: { eyes: [eye(-212, 404, 44, 62)], strokes: [line(arc(222, 408, 158, 64, true), 42), line('M-92 512 C-52 566 40 574 100 498')] },
  side: { eyes: [eye(-60, 402, 42, 58), eye(330, 402, 40, 56)], strokes: [line(arc(150, 498, 124, 44))] },
  sulk: {
    eyes: [],
    strokes: [line('M-296 392 L-146 392'), line('M146 392 L296 392'), line('M-56 540 C-22 516 22 516 56 540', 38)],
    dots: [eye(-214, 424, 36, 30), eye(228, 424, 36, 30)],
  },
};

/** 볼터치 가운데 x (왼쪽, 오른쪽). 눈 바깥 끝에서 떨어뜨려 표정이 한쪽으로 쏠려도 겹치지 않는다 */
export const blushX = (expr: Expression): [number, number] => {
  const { eyes } = FACES[expr];
  if (!eyes.length) return [-356, 356];
  return [Math.min(...eyes.map((e) => e.cx - e.rx)) - 92, Math.max(...eyes.map((e) => e.cx + e.rx)) + 92];
};

/** 깜빡일 때 감은 눈 */
export const closedEye = (e: Eye) => arc(e.cx, e.cy + 10, e.rx * 2.6, e.ry * 0.7);
