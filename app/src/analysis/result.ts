// 모델 출력(항목별 4단계 확률) → 화면이 쓰는 결과 형식. 서버 app/model_base.py와 같은 계산.
import { ITEM_ORDER, type AnalysisResult, type ItemKey, type ItemResult } from '@/domain/items';
import { expectedValue } from '@/domain/judge';
import { SCALP_TYPE_RULE_VERSION, scalpTypeOf } from '@/domain/scalpType';
import type { Crop, Quality } from './quality';

export const RULE_VERSION = SCALP_TYPE_RULE_VERSION;
const REFERENCE_ONLY: ItemKey[] = ['hair_loss'];

export type Probs = Record<ItemKey, number[]>;

export class ModelContractError extends Error {}

/** 6항목 모두, 확률 4개, 음수 없음, 합 1(±0.01). 합을 1로 맞추고 소수 4자리로 */
export function validateProbs(raw: Partial<Record<string, number[]>>): Probs {
  const out = {} as Probs;
  for (const key of ITEM_ORDER) {
    const p = raw[key];
    if (!p) throw new ModelContractError(`missing item: ${key}`);
    if (p.length !== 4) throw new ModelContractError(`${key}: need 4 probabilities, got ${p.length}`);
    if (p.some((x) => !(x >= 0))) throw new ModelContractError(`${key}: negative or NaN probability`);
    const total = p.reduce((a, b) => a + b, 0);
    if (Math.abs(total - 1) > 0.01) throw new ModelContractError(`${key}: probabilities sum to ${total.toFixed(4)}`);
    const norm = p.map((x) => Math.round((x / total) * 1e4) / 1e4);
    norm[3] = Math.round((1 - norm[0] - norm[1] - norm[2]) * 1e4) / 1e4;
    out[key] = norm;
  }
  return out;
}

/** 1 - 평균 정규화 엔트로피. 1에 가까울수록 모델이 확신 */
export function confidence(probs: number[][]): number {
  const ents = probs.map((p) => -p.reduce((s, x) => (x > 0 ? s + x * Math.log(x) : s), 0) / Math.log(4));
  return ents.length ? Math.round((1 - ents.reduce((a, b) => a + b, 0) / ents.length) * 1000) / 1000 : 0;
}

export function buildResult(
  raw: Partial<Record<string, number[]>>,
  quality: Quality,
  crop: Crop | null,
  modelVersion: string,
  latencyMs: number,
): AnalysisResult {
  const probs = validateProbs(raw);
  const items: Record<string, ItemResult> = {};
  for (const key of ITEM_ORDER) {
    const p = probs[key];
    // grade(가장 높은 확률의 단계, 동점이면 낮은 단계)는 기록용. 화면 계산은 모두 expected로 한다
    items[key] = { probs: p, expected: expectedValue(p), grade: p.indexOf(Math.max(...p)), reference_only: REFERENCE_ONLY.includes(key) };
  }
  return {
    status: 'ok',
    model_version: modelVersion,
    rule_version: RULE_VERSION,
    quality,
    crop,
    items,
    scalp_type: scalpTypeOf(items),
    heatmaps: {},
    confidence: confidence(Object.values(probs)),
    latency_ms: Math.round(latencyMs),
  };
}

export function qualityLowResult(quality: Quality, crop: Crop | null, modelVersion: string): AnalysisResult {
  return { status: 'quality_low', model_version: modelVersion, rule_version: RULE_VERSION, quality, crop, latency_ms: 0 };
}

/** 두피 판정 헤드가 두피가 아니라고 했을 때 (다시 찍기를 권한다). 사진은 저장돼 있고 사용자는 이 사진으로 계속할 수도 있다 */
export function notScalpResult(quality: Quality, crop: Crop | null, modelVersion: string, latencyMs = 0): AnalysisResult {
  return { status: 'not_scalp', model_version: modelVersion, rule_version: RULE_VERSION, quality, crop, latency_ms: Math.round(latencyMs) };
}
