import cropCases from '../../../../shared/test-cases/model_crop.json';
import meta from '../../../assets/models/ordinal_hairmix_int8dyn.json';
import { ITEM_ORDER } from '@/domain/items';
import { validateProbs } from '../result';
import { CIRCLE_FILL_MAX, LENS_INSET, litFill, MODEL_H, MODEL_W, modelCrop, outputToProbs, rgbaToModelInput } from '../tfliteIO';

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

describe('모델 약속 (ordinal_hairmix_int8dyn.json)', () => {
  it('입력 크기와 항목이 앱과 맞다', () => {
    expect(meta.input.shape).toEqual([1, MODEL_H, MODEL_W, 3]);
    expect([...meta.output.item_order].sort()).toEqual([...ITEM_ORDER].sort());
  });
});
