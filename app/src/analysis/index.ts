// 폰 안 분석: 사진 → 품질 검사 → (통과하면) 모델 → 결과 형식. 서버 없이 돈다.
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import * as jpeg from 'jpeg-js';

import { base64ToArrayBuffer } from '@/data/image';
import type { AnalysisResult } from '@/domain/items';
import { MockDeviceModel, type DeviceModel } from './model';
import { ANALYSIS_SIZE, measureQuality, toGray } from './quality';
import { buildResult, notScalpResult } from './result';
import { isScalp } from './scalp';
import { TfliteScalpModel } from './tfliteModel';

export { setModelFallbackListener } from './tfliteModel';

// 기본은 실제 모델(TFLite fp16)이다. 가짜 모델(mock)은 EXPO_PUBLIC_DEVICE_MODEL=mock 으로 켜거나 웹에서만 쓴다.
// 예전에는 tflite로 "켜야" 했는데, 서버를 그 값 없이 띄우면 가짜 모델이 돌아 두피 판정도 점수도 가짜였다 (2026-11-29).
// 이 값은 앱을 빌드할 때가 아니라 Metro 서버가 번들을 만들 때 서버 환경에서 읽힌다 (eas.json env는 개발용 빌드 APK에만 닿는다).
// 개발용 빌드가 필요하다: Expo Go에는 TFLite 네이티브 모듈이 없다. docs/model-integration.md
// Expo Go(스토어 앱)에도 네이티브 모듈이 없으니 가짜 모델로 화면 흐름만 볼 수 있게 한다 (2026-11-30)
const IN_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
export const DEVICE_MODEL: 'tflite' | 'mock' = Platform.OS === 'web' || IN_EXPO_GO || process.env.EXPO_PUBLIC_DEVICE_MODEL === 'mock' ? 'mock' : 'tflite';
let model: DeviceModel = DEVICE_MODEL === 'tflite' ? new TfliteScalpModel() : new MockDeviceModel();

/** 마지막 분석의 두피 판정 값 (events에 남겨 기기 없이 원인을 보려고). 가짜 모델이면 prob이 없다 */
export function lastScalpCheck() {
  return { model: DEVICE_MODEL, prob: model.lastScalpProb ?? null, threshold: model.scalpThreshold ?? null, version: model.modelVersion };
}
export function setDeviceModel(m: DeviceModel) {
  model = m;
}

/** 원본 너비와, 품질 검사용으로 줄인 회색조 사진 */
async function loadGray(uri: string) {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const small = await ImageManipulator.manipulate(uri).resize({ width: ANALYSIS_SIZE }).renderAsync();
  const saved = await small.saveAsync({ format: SaveFormat.JPEG, compress: 0.9, base64: true });
  const decoded = jpeg.decode(new Uint8Array(base64ToArrayBuffer(saved.base64!)), { useTArray: true, formatAsRGBA: true });
  return { originalWidth: original.width, width: decoded.width, height: decoded.height, gray: toGray(decoded.data, decoded.width, decoded.height) };
}

export type AnalyzeOptions = {
  /** 사용자가 "이 사진으로 계속"을 골랐다 → 두피 판정에서 걸려도 그대로 분석한다 */
  skipScalpCheck?: boolean;
};

// 촬영 직후 두피 판정(checkScalpOnDevice)에서 모델을 한 번 돌린 결과를 같은 사진의 본 분석이 다시 쓴다 (같은 모델·같은 사진이면 결과가 같다).
// 기본 모델로 돌릴 때만 쓴다 (성능 실험은 모델을 직접 넘겨 매번 새로 재야 해서 캐시를 안 탄다)
type Inferred = {
  uri: string;
  quality: ReturnType<typeof measureQuality>['quality'];
  crop: ReturnType<typeof measureQuality>['crop'];
  probs: Record<string, number[]> | null;
  scalpProb: number | null;
  threshold: number | null;
  version: string;
  ms: number;
};
let cache: Inferred | null = null;

async function infer(uri: string, useModel: DeviceModel): Promise<Inferred> {
  const cacheable = useModel === model;
  if (cacheable && cache?.uri === uri) return cache;
  const started = Date.now();
  const img = await loadGray(uri);
  const { quality, crop } = measureQuality(img.gray, img.width, img.height, img.originalWidth);
  // 렌즈 시야가 아예 안 보이는 까만 사진: 모델에 넣을 영역이 없다
  const probs = crop ? await useModel.predict({ uri, crop, gray: img.gray }) : null;
  const r: Inferred = {
    uri, quality, crop, probs,
    scalpProb: probs ? useModel.lastScalpProb ?? null : null,
    threshold: useModel.scalpThreshold ?? null,
    version: useModel.modelVersion,
    ms: Date.now() - started,
  };
  if (cacheable) cache = r;
  return r;
}

/**
 * 촬영 직후 "두피가 보이나" 판정 (두피 판정 헤드, 분석 화면 전에). 두피가 아니면 scalp=false → 다시 찍기를 권한다.
 * 모델이 두피 값을 안 내면(가짜 모델) 막지 않는다.
 */
export async function checkScalpOnDevice(uri: string, useModel: DeviceModel = model): Promise<{ scalp: boolean; prob: number | null; threshold: number | null }> {
  const r = await infer(uri, useModel);
  if (!r.crop) return { scalp: false, prob: null, threshold: r.threshold };
  return { scalp: isScalp(r.scalpProb, r.threshold ?? undefined), prob: r.scalpProb, threshold: r.threshold };
}

/**
 * 사진 → 결과. 초점·밝기로 사진을 거르지 않는다: 두피 판정 헤드(모델 출력 1)가 두피가 아니라고 하면 not_scalp로 돌려
 * 다시 찍기를 권한다 (skipScalpCheck면 그대로 분석). 렌즈 시야(crop)는 밝은 영역으로 찾는다.
 */
export async function analyzeOnDevice(uri: string, useModel: DeviceModel = model, opts: AnalyzeOptions = {}): Promise<AnalysisResult> {
  const r = await infer(uri, useModel);
  if (!r.crop || !r.probs) return notScalpResult(r.quality, r.crop, r.version);
  if (!isScalp(r.scalpProb, r.threshold ?? undefined, opts.skipScalpCheck)) return notScalpResult(r.quality, r.crop, r.version, r.ms);
  return buildResult(r.probs, r.quality, r.crop, r.version, r.ms);
}
