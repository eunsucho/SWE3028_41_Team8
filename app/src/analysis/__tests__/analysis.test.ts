import { ITEM_ORDER } from '@/domain/items';
import { compareWithPrevious } from '../compare';
import { MockDeviceModel } from '../model';
import { measureQuality, toGray } from '../quality';
import { buildResult, confidence, ModelContractError, validateProbs } from '../result';

const W = 320;
const H = 240;

/** 현미경 사진처럼: 가운데 원 안에만 질감, 바깥은 검정 (서버 테스트의 scalp_like_jpeg와 같은 모양) */
function scalpLike(texture = 90, base = 125, seed = 1): Uint8Array {
  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
  const g = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const inside = (y - H / 2) ** 2 + (x - W / 2) ** 2 < (H * 0.45) ** 2;
      g[y * W + x] = inside ? base + Math.floor(rand() * texture) : 0;
    }
  }
  return g;
}

describe('measureQuality (폰 품질 검사)', () => {
  it('질감 있는 렌즈 사진은 통과, 크롭은 원본 좌표로', () => {
    const { quality, crop } = measureQuality(scalpLike(), W, H, 640);
    expect(quality.passed).toBe(true);
    expect(quality.reason).toBeNull();
    expect(crop!.width).toBeGreaterThan(400); // 시야 지름 ≈ 0.9H × 2배
    expect(crop!.width).toBeLessThan(640); // 검은 테두리는 잘림
  });
  it('어두우면 brightness로 실패', () => {
    const { quality, crop } = measureQuality(new Uint8Array(W * H).fill(8), W, H, 640);
    expect(quality).toMatchObject({ passed: false, reason: 'brightness' });
    expect(crop).toBeNull();
  });
  it('밋밋하면(초점 안 맞음) focus로 실패', () => {
    const { quality } = measureQuality(scalpLike(0, 150), W, H, 640);
    expect(quality).toMatchObject({ passed: false, reason: 'focus' });
  });
  it('RGBA → 회색조 가중치', () => {
    expect(Array.from(toGray([255, 0, 0, 255, 0, 255, 0, 255], 2, 1))).toEqual([76, 149]);
  });
});

const flat = (p: number[]) => Object.fromEntries(ITEM_ORDER.map((k) => [k, p]));

describe('buildResult (모델 출력 → 결과 형식)', () => {
  const q = { focus: 0.6, brightness: 0.5, vignette: 0.3, passed: true, reason: null };
  it('기대값·단계·참고 항목·두피 타입을 채운다', () => {
    const r = buildResult(flat([0.1, 0.6, 0.2, 0.1]), q, { x: 0, y: 0, width: 10, height: 10 }, 'm', 12);
    expect(r.items!.excess_sebum).toMatchObject({ expected: 1.3, grade: 1, reference_only: false });
    expect(r.items!.hair_loss.reference_only).toBe(true);
    expect(r.scalp_type).toBe('seborrheic'); // 각질·피지·홍반·농포·비듬 모두 '있음'에 가장 가까운 타입
    expect(r.confidence).toBeGreaterThan(0);
    expect(r.heatmaps).toEqual({});
  });
  it('항목이 빠지거나 합이 1이 아니면 거부', () => {
    const missing = flat([0.25, 0.25, 0.25, 0.25]);
    delete missing.dandruff;
    expect(() => validateProbs(missing)).toThrow(ModelContractError);
    expect(() => validateProbs(flat([0.5, 0.5, 0.5, 0.5]))).toThrow(/sum/);
  });
  it('확신도: 한쪽으로 몰리면 1, 고르면 0', () => {
    expect(confidence([[1, 0, 0, 0]])).toBe(1);
    expect(confidence([[0.25, 0.25, 0.25, 0.25]])).toBe(0);
  });
});

describe('MockDeviceModel', () => {
  it('같은 사진이면 같은 결과, 확률 합 1', async () => {
    const m = new MockDeviceModel();
    const input = { uri: 'x', crop: { x: 0, y: 0, width: 1, height: 1 }, gray: scalpLike() };
    const a = await m.predict(input);
    expect(await m.predict(input)).toEqual(a);
    for (const p of Object.values(a)) expect(p.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 6);
    expect(() => validateProbs(a)).not.toThrow();
  });
});

describe('compareWithPrevious', () => {
  const q = { focus: 0.6, brightness: 0.5, vignette: 0.3, passed: true, reason: null };
  const before = buildResult(flat([0, 0, 1, 0]), q, null, 'm', 0); // 모두 2.0
  const after = buildResult({ ...flat([0, 0, 1, 0]), excess_sebum: [0, 1, 0, 0] }, q, null, 'm', 0); // 피지만 1.0
  it('직전 기록이 없으면 비교 없음', () => {
    expect(compareWithPrevious(after, 9, null)).toEqual({ changes: {}, prev_observation_id: null, condition_match: null });
  });
  it('참고 항목은 빼고 비교, 감은 시간 조건도 판단', () => {
    const c = compareWithPrevious(after, 9, { id: 'p', result: before, washed_hours_ago: 48 });
    expect(c.changes.excess_sebum).toBe('improved');
    expect(c.changes.dandruff).toBe('same');
    expect(c.changes.hair_loss).toBeUndefined();
    expect(c).toMatchObject({ prev_observation_id: 'p', condition_match: false });
  });
});
