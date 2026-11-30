import cropCases from '../../../../shared/test-cases/model_crop.json';
import meta from '../../../assets/models/ordinal_hairmix.json';
import { ITEM_ORDER } from '@/domain/items';
import { validateProbs } from '../result';
import { CIRCLE_FILL_MAX, LENS_INSET, litFill, logitsToProbs, MODEL_H, MODEL_W, modelCrop, outputToProbs, rgbaToModelInput, shadesOfGrayInput } from '../tfliteIO';

function grayImage(width: number, height: number, lit: (x: number, y: number) => boolean) {
  const g = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) g[y * width + x] = lit(x, y) ? 180 : 0;
  return g;
}

describe('litFill', () => {
  it('원 모양 렌즈 시야는 π/4 근처라 기준보다 낮다', () => {
    const g = grayImage(320, 240, (x, y) => (x - 160) ** 2 + (y - 120) ** 2 <= 100 ** 2);
    const fill = litFill(g, 320);
    expect(fill).toBeGreaterThan(0.75);
    expect(fill).toBeLessThan(CIRCLE_FILL_MAX);
  });

  it('꽉 찬 사각형 사진은 1이다', () => {
    expect(litFill(grayImage(320, 240, () => true), 320)).toBe(1);
  });

  it('모두 어두우면 0이다', () => {
    expect(litFill(grayImage(32, 24, () => false), 32)).toBe(0);
  });
});

describe('modelCrop (서버와 같은 케이스: shared/test-cases/model_crop.json)', () => {
  it('기준값이 케이스 파일과 같다', () => {
    expect(CIRCLE_FILL_MAX).toBe(cropCases.circle_fill_max);
    expect(LENS_INSET).toBe(cropCases.lens_inset);
  });

  it.each(cropCases.cases)('$name', ({ crop, fill, expected }) => {
    expect(modelCrop(crop, fill)).toEqual(expected);
  });
});

describe('modelCrop', () => {
  it('렌즈 원이면 원 안의 4:3 직사각형 (대각선 = 지름×LENS_INSET)', () => {
    const crop = { x: 500, y: 100, width: 2000, height: 2000 };
    const r = modelCrop(crop, 0.785);
    expect(r.width / r.height).toBeCloseTo(4 / 3, 2);
    expect(Math.hypot(r.width, r.height)).toBeCloseTo(2000 * LENS_INSET, -1);
    // 가운데 정렬
    expect(r.x + r.width / 2).toBeCloseTo(1500, 0);
    expect(r.y + r.height / 2).toBeCloseTo(1100, 0);
  });

  it('사각형 사진이면 가운데의 가장 큰 4:3', () => {
    expect(modelCrop({ x: 0, y: 0, width: 640, height: 480 }, 1)).toEqual({ x: 0, y: 0, width: 640, height: 480 });
    expect(modelCrop({ x: 0, y: 0, width: 1000, height: 480 }, 1)).toEqual({ x: 180, y: 0, width: 640, height: 480 });
    expect(modelCrop({ x: 0, y: 0, width: 640, height: 640 }, 1)).toEqual({ x: 0, y: 80, width: 640, height: 480 });
  });
});

describe('rgbaToModelInput', () => {
  it('알파를 빼고 RGB 0~255를 그대로 넣는다 (정규화는 모델 안)', () => {
    const out = rgbaToModelInput(new Uint8Array([10, 20, 30, 255, 200, 100, 0, 255]), 2);
    expect(Array.from(out)).toEqual([10, 20, 30, 200, 100, 0]);
  });
});

describe('outputToProbs', () => {
  it('모델 출력 순서(json item_order)로 짝짓는다. 앱 화면 순서와 달라도 항목이 섞이지 않는다', () => {
    const order = meta.output.item_order;
    expect(order).not.toEqual(ITEM_ORDER); // 순서가 달라서 이 테스트가 필요하다
    const out = new Float32Array(24);
    order.forEach((_, i) => out.set([0, 0, 0, 0].map((__, l) => (l === i % 4 ? 0.7 : 0.1)), i * 4));
    const probs = outputToProbs(out, order);
    order.forEach((key, i) => expect(probs[key].indexOf(Math.max(...probs[key]))).toBe(i % 4));
    expect(() => validateProbs(probs)).not.toThrow();
  });

  it('출력 길이가 다르면 멈춘다', () => {
    expect(() => outputToProbs(new Float32Array(20), meta.output.item_order)).toThrow();
  });
});

describe('모델 약속 (ordinal_hairmix.json)', () => {
  it('입력 크기와 항목이 앱과 맞다', () => {
    expect(meta.input.shape).toEqual([1, MODEL_H, MODEL_W, 3]);
    expect([...meta.output.item_order].sort()).toEqual([...ITEM_ORDER].sort());
  });
});

describe('logitsToProbs (보정 softmax)', () => {
  const items = ['a', 'b'];
  const calib = { per_type: { A: { a: [1, 1, 1, 1], b: [0, 0, 0, 0] }, B: { a: [2, 2, 2, 2], b: [0, 0, 1, 0] } } };

  it('항목마다 확률 합이 1이고 음수가 없다 (로짓에 음수가 있어도)', () => {
    const p = logitsToProbs(new Float32Array([-3, 0, 2, 5, 1, -1, 0, 4]), items, ['A', 'B'], calib);
    for (const k of items) {
      expect(p[k]).toHaveLength(4);
      expect(p[k].reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
      expect(Math.min(...p[k])).toBeGreaterThanOrEqual(0);
    }
  });

  it('a=1, b=0이면 보통의 softmax', () => {
    const p = logitsToProbs(new Float32Array([0, 0, 0, 0, 0, 0, 0, 0]), items, ['A', 'B'], calib);
    expect(p.a).toEqual([0.25, 0.25, 0.25, 0.25]);
  });

  it('a·b를 적용한다 (z*2 + b)', () => {
    const p = logitsToProbs(new Float32Array([0, 0, 0, 0, 0, 0, 0, 0]), items, ['A', 'B'], calib);
    // B: z = [0,0,1,0] → softmax
    const e = [1, 1, Math.E, 1];
    const s = e.reduce((a, b) => a + b, 0);
    p.b.forEach((v, i) => expect(v).toBeCloseTo(e[i] / s, 6));
  });

  it('보정이 없는 유형이면 던진다', () => {
    expect(() => logitsToProbs(new Float32Array(8), items, ['A', 'X'], calib)).toThrow('missing calibration');
  });
});

describe('shadesOfGrayInput (학습 전처리 shades_of_gray와 같은 값)', () => {
  // 파이썬(cls_mtl train.py shades_of_gray, numpy)으로 만든 4×4 사진. 붉은 조명을 흉내 내려고 R 채널을 1.4배 키웠다
  const CASE = {"rgb": [[255, 160, 175], [255, 148, 198], [255, 57, 14], [106, 72, 223], [255, 1, 127], [255, 33, 204], [42, 119, 209], [107, 87, 71], [255, 65, 253], [158, 122, 129], [208, 141, 130], [255, 206, 202], [250, 159, 87], [255, 119, 55], [255, 41, 219], [218, 29, 11]], "expected": [[209, 218, 177], [209, 201, 200], [209, 77, 14], [86, 98, 225], [209, 1, 128], [209, 45, 206], [34, 162, 211], [87, 118, 71], [209, 88, 255], [129, 166, 130], [170, 192, 131], [209, 255, 204], [204, 216, 88], [209, 162, 55], [209, 55, 221], [178, 39, 11]]} as { rgb: number[][]; expected: number[][] };
  const rgba = new Uint8Array(CASE.rgb.flatMap(([r, g, b]) => [r, g, b, 255]));

  it('파이썬 결과와 ±1 안에서 같다 (float32 대 float64 버림 차이)', () => {
    const out = shadesOfGrayInput(rgba, CASE.rgb.length);
    expect(out).toHaveLength(CASE.rgb.length * 3);
    CASE.expected.forEach((px, i) => px.forEach((v, c) => expect(Math.abs(out[i * 3 + c] - v)).toBeLessThanOrEqual(1)));
  });

  it('색 치우침을 줄인다: 붉은 사진의 채널 평균이 서로 가까워진다', () => {
    const before = [0, 1, 2].map((c) => CASE.rgb.reduce((s, p) => s + p[c], 0) / CASE.rgb.length);
    const out = shadesOfGrayInput(rgba, CASE.rgb.length);
    const after = [0, 1, 2].map((c) => CASE.rgb.reduce((s, _p, i) => s + out[i * 3 + c], 0) / CASE.rgb.length);
    expect(Math.max(...after) - Math.min(...after)).toBeLessThan(Math.max(...before) - Math.min(...before));
  });

  it('0~255 정수만 나온다', () => {
    for (const v of shadesOfGrayInput(rgba, CASE.rgb.length)) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(255);
    }
  });
});
