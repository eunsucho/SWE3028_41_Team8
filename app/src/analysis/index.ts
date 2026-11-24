// 폰 안 분석: 사진 → 품질 검사 → (통과하면) 모델 → 결과 형식. 서버 없이 돈다.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as jpeg from 'jpeg-js';

import { base64ToArrayBuffer } from '@/data/image';
import type { AnalysisResult } from '@/domain/items';
import { MockDeviceModel, type DeviceModel } from './model';
import { ANALYSIS_SIZE, measureQuality, toGray } from './quality';
import { buildResult, qualityLowResult } from './result';
import { TfliteScalpModel } from './tfliteModel';

export { setModelFallbackListener } from './tfliteModel';

// EXPO_PUBLIC_DEVICE_MODEL=tflite → 비전팀 실제 모델 (개발용 빌드 필요)
// 비워 두면 가짜 모델 (Expo Go에서도 돈다). docs/model-integration.md "폰에서 돌리기"
export const DEVICE_MODEL = process.env.EXPO_PUBLIC_DEVICE_MODEL === 'tflite' ? 'tflite' : 'mock';
let model: DeviceModel = DEVICE_MODEL === 'tflite' ? new TfliteScalpModel() : new MockDeviceModel();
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

export async function analyzeOnDevice(uri: string): Promise<AnalysisResult> {
  const started = Date.now();
  const img = await loadGray(uri);
  const { quality, crop } = measureQuality(img.gray, img.width, img.height, img.originalWidth);
  if (!quality.passed || !crop) return qualityLowResult(quality, crop, model.modelVersion);
  const probs = await model.predict({ uri, crop, gray: img.gray });
  return buildResult(probs, quality, crop, model.modelVersion, Date.now() - started);
}
