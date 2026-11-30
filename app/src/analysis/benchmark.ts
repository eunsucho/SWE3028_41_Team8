// 폰에서 TFLite 모델 추론속도·메모리·크기를 재는 실험 (화면: src/app/(app)/bench.tsx).
// 네이티브 모듈이라 개발용 빌드에서만 돈다. 메모리는 UsbCamera 네이티브 모듈의 getMemoryInfo가 있어야 보인다 (앱을 다시 빌드한 뒤).
import { requireOptionalNativeModule } from 'expo';

import { analyzeOnDevice } from './index';
import { maxAbsDiff, summarize, type Stats } from './benchStats';
import calibJson from '../../assets/models/hairmix_p05_scalpaug_calib.json';
import { type ItemScore, scoreItems } from './scoring';
import { TfliteScalpModel, VARIANTS } from './tfliteModel';
import meta from '../../assets/models/ordinal_hairmix.json';
import { MODEL_H, MODEL_W } from './tfliteIO';

export const WARMUP_RUNS = 3;
export const MEASURED_RUNS = 20;

// 앱이 쓰는 모델(fp16) 하나. 다른 모델을 재 보려면 여기에 항목을 더하면 된다 (logits: 출력이 로짓이라 보정 softmax가 필요한지)
export const BENCH_VARIANTS = [
  { key: 'fp16', logits: true, label: 'FP16 (앱이 쓰는 모델)', file: () => VARIANTS[0].file() },
] as const;
export type BenchKey = (typeof BENCH_VARIANTS)[number]['key'];

export type MemorySnapshot = { pssMb: number | null; nativeHeapMb: number | null; rssMb: number | null; peakRssMb: number | null };

export type BenchResult = {
  key: BenchKey;
  label: string;
  sizeMb: number | null;
  loadMs: number;
  /** 워밍업 3회 (ms) */
  warmup: number[];
  /** 측정 20회 (ms) */
  runs: number[];
  stats: Stats;
  /** 같은 입력을 넣은 출력끼리의 최대 차이 (0이면 매번 같음) */
  outputDrift: number;
  outputSample: number[];
  memory: { before: MemorySnapshot; afterLoad: MemorySnapshot; afterRuns: MemorySnapshot } | null;
};

type MemoryInfoRaw = { pssKb: number; nativePssKb: number; nativeHeapKb: number; rssKb: number | null; peakRssKb: number | null };
const usbModule = requireOptionalNativeModule<{ getMemoryInfo?: () => MemoryInfoRaw }>('UsbCamera');
const kbToMb = (kb: number | null | undefined) => (kb == null ? null : kb / 1024);

/** 이 앱 프로세스의 메모리. 네이티브 함수가 없는 빌드(재빌드 전)에서는 null */
export function readMemory(): MemorySnapshot | null {
  try {
    const m = usbModule?.getMemoryInfo?.();
    if (!m) return null;
    return { pssMb: kbToMb(m.pssKb), nativeHeapMb: kbToMb(m.nativeHeapKb), rssMb: kbToMb(m.rssKb), peakRssMb: kbToMb(m.peakRssKb) };
  } catch {
    return null;
  }
}
export const memorySupported = () => typeof usbModule?.getMemoryInfo === 'function';

/** 같은 입력으로 모델 사이를 공평하게 비교하려고 값이 고정된 가짜 사진(0~255)을 만든다 */
export function makeInput(): Float32Array {
  const input = new Float32Array(MODEL_H * MODEL_W * 3);
  let seed = 12345;
  for (let i = 0; i < input.length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0; // LCG
    input[i] = (seed >>> 24) % 256;
  }
  return input;
}

async function fileSizeMb(uri: string): Promise<number | null> {
  try {
    const blob = await (await fetch(uri)).blob();
    return blob.size / (1024 * 1024);
  } catch {
    return null;
  }
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const tick = () => new Promise<void>((r) => setTimeout(r, 0)); // 화면이 진행률을 그릴 틈

/** 모델 하나를 불러와 워밍업 3회 + 측정 20회. 불러오기·실행이 실패하면 예외 (화면이 메시지를 보여준다) */
export async function runBenchmark(key: BenchKey, onProgress?: (text: string) => void): Promise<BenchResult> {
  const variant = BENCH_VARIANTS.find((v) => v.key === key)!;
  const before = readMemory();

  onProgress?.('모델 파일 준비 중…');
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { loadTensorflowModel } = require('react-native-fast-tflite') as typeof import('react-native-fast-tflite');
  const { Asset } = require('expo-asset') as typeof import('expo-asset');
  /* eslint-enable @typescript-eslint/no-require-imports */
  const asset = await Asset.fromModule(variant.file() as number).downloadAsync();
  const url = asset.localUri ?? asset.uri;
  const sizeMb = await fileSizeMb(url);

  onProgress?.('모델 불러오는 중…');
  await tick();
  const t0 = now();
  const net = await loadTensorflowModel({ url }, []); // 앱 분석과 같은 설정 (CPU)
  const loadMs = now() - t0;
  const afterLoad = readMemory();

  const input = makeInput();
  const buffer = input.buffer as ArrayBuffer;
  const outputs: Float32Array[] = [];
  const warmup: number[] = [];
  const runs: number[] = [];

  for (let i = 0; i < WARMUP_RUNS; i++) {
    onProgress?.(`워밍업 ${i + 1}/${WARMUP_RUNS}`);
    await tick();
    const s = now();
    await net.run([buffer]);
    warmup.push(now() - s);
  }
  for (let i = 0; i < MEASURED_RUNS; i++) {
    onProgress?.(`측정 ${i + 1}/${MEASURED_RUNS}`);
    await tick();
    const s = now();
    const [out] = await net.run([buffer]);
    runs.push(now() - s);
    outputs.push(new Float32Array(out));
  }
  const afterRuns = readMemory();

  const drift = outputs.reduce((m, o) => Math.max(m, maxAbsDiff(outputs[0], o)), 0);
  return {
    key,
    label: variant.label,
    sizeMb,
    loadMs,
    warmup,
    runs,
    stats: summarize(runs)!,
    outputDrift: drift,
    outputSample: Array.from(outputs[0]).slice(0, 8),
    memory: before && afterLoad && afterRuns ? { before, afterLoad, afterRuns } : null,
  };
}

/** 전체 시간(사진 → 결과) 결과를 마크다운 표로 */
export function e2eToText(results: E2EResult[]): string {
  if (!results.length) return '';
  const f = (v: number) => v.toFixed(1);
  const rows = results.map((r) => `| ${r.key} | ${f(r.total.mean)} | ${f(r.total.median)} | ${f(r.total.std)} | ${f(r.total.min)} | ${f(r.total.max)} | ${f(r.total.p95)} | ${f(r.stages.qualityMs)} | ${f(r.stages.preprocessMs)} | ${f(r.stages.inferMs)} | ${f(r.stages.postprocessMs)} |`);
  const scoreRows = results
    .filter((r) => r.scores)
    .map((r) => `| ${r.key} | ${r.scores!.map((x) => `${x.name} ${x.score}`).join(', ')} |`);
  const scoreText = scoreRows.length ? `\n\n유형별 점수 (40~100점, 높을수록 좋음)\n\n| 모델 | 점수 |\n|---|---|\n${scoreRows.join('\n')}` : '';
  return scoreText + `\n\n전체 시간 (사진 → 결과, 실제 사진 1장, 워밍업 ${WARMUP_RUNS}회 + 측정 ${MEASURED_RUNS}회)\n\n| 모델 | 평균ms | 중앙값ms | 표준편차 | 최소 | 최대 | p95 | 사진읽기·품질검사 | 전처리 | 추론 | 후처리 |\n|---|---|---|---|---|---|---|---|---|---|---|\n${rows.join('\n')}`;
}

/** 결과를 복사해 붙여 넣기 좋은 텍스트(마크다운 표)로 */
export function resultsToText(results: BenchResult[]): string {
  const f = (v: number | null, d = 1) => (v == null ? '-' : v.toFixed(d));
  const head = '| 모델 | 크기MB | 로딩ms | 평균ms | 중앙값ms | 표준편차 | 최소 | 최대 | p95 | PSS증가MB | RSS MB(실행후) |\n|---|---|---|---|---|---|---|---|---|---|---|';
  const rows = results.map((r) => {
    const m = r.memory;
    const pss = m && m.before.pssMb != null && m.afterRuns.pssMb != null ? m.afterRuns.pssMb - m.before.pssMb : null;
    return `| ${r.key} | ${f(r.sizeMb, 2)} | ${f(r.loadMs, 0)} | ${f(r.stats.mean)} | ${f(r.stats.median)} | ${f(r.stats.std)} | ${f(r.stats.min)} | ${f(r.stats.max)} | ${f(r.stats.p95)} | ${f(pss)} | ${f(m?.afterRuns.rssMb ?? null, 0)} |`;
  });
  return `워밍업 ${WARMUP_RUNS}회 + 측정 ${MEASURED_RUNS}회, 입력 ${MODEL_W}x${MODEL_H}, CPU\n\n${head}\n${rows.join('\n')}`;
}

export type E2EResult = {
  key: BenchKey;
  /** 사진 열기·품질 검사 ~ 결과 만들기까지 전부 (ms), 측정 20회 */
  total: Stats;
  /** 구간별 평균 (ms): 사진 읽기·품질 검사·결과 만들기 / 전처리(자르기·리사이즈·JPEG 디코드·float 변환) / 모델 추론 / 후처리(확률 변환) */
  stages: { qualityMs: number; preprocessMs: number; inferMs: number; postprocessMs: number };
  /** 워밍업 3회 (모델 불러오기가 첫 회에 들어 있다) */
  warmup: number[];
  /** 마지막 측정의 유형별 점수 (40~100점). 로짓 모델(보정값이 있는 모델)만 */
  scores: ItemScore[] | null;
};

/** 실제 사진 한 장으로 앱의 분석 전체(사진 → 결과)를 워밍업 3회 + 측정 20회. 사진은 품질 검사를 통과해야 한다 */
export async function runEndToEnd(key: BenchKey, uri: string, onProgress?: (text: string) => void): Promise<E2EResult> {
  const variant = BENCH_VARIANTS.find((v) => v.key === key)!;
  // 이 모델 하나만 쓰는 분석기 (앞 형식이 실패해 다른 형식으로 넘어가는 일이 없게)
  const model = new TfliteScalpModel([
    { key, modelVersion: key, file: variant.file, logitCalibration: variant.logits ? { calib: calibJson, types: calibJson.types } : undefined },
  ]);
  const one = async () => {
    const t0 = now();
    const res = await analyzeOnDevice(uri, model, { skipScalpCheck: true }); // 속도만 재므로 두피 판정으로 막지 않는다
    const total = now() - t0;
    if (res.status !== 'ok' || !model.lastTiming) throw new Error(`이 사진은 분석하지 못했어요 (${res.status}). 렌즈로 찍은 다른 두피 사진을 골라 주세요`);
    return { total, res, ...model.lastTiming };
  };

  const warmup: number[] = [];
  for (let i = 0; i < WARMUP_RUNS; i++) {
    onProgress?.(`전체 워밍업 ${i + 1}/${WARMUP_RUNS}`);
    await tick();
    warmup.push((await one()).total);
  }
  const rows: Awaited<ReturnType<typeof one>>[] = [];
  for (let i = 0; i < MEASURED_RUNS; i++) {
    onProgress?.(`전체 측정 ${i + 1}/${MEASURED_RUNS}`);
    await tick();
    rows.push(await one());
  }
  const avg = (f: (r: (typeof rows)[number]) => number) => rows.reduce((a, r) => a + f(r), 0) / rows.length;
  const total = summarize(rows.map((r) => r.total))!;
  const preprocessMs = avg((r) => r.preprocessMs);
  const inferMs = avg((r) => r.inferMs);
  const postprocessMs = avg((r) => r.postprocessMs);
  // predict 밖의 시간: 사진 읽기 + 품질 검사 + 결과 만들기. 앞쪽(사진 읽기·품질 검사)이 대부분이다
  const outside = total.mean - preprocessMs - avg((r) => r.inferMs + r.postprocessMs);
  const last = rows[rows.length - 1].res;
  const scores = variant.logits && last.items
    ? scoreItems(Object.fromEntries(Object.entries(last.items).map(([k, v]) => [k, v.expected])), meta.output.item_order, calibJson)
    : null;
  return { key, total, warmup, scores, stages: { qualityMs: outside, preprocessMs, inferMs, postprocessMs } };
}
