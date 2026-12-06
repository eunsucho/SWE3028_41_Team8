// 웹 빌드용 자리(손님 웹 리포트만 웹에서 쓴다). 웹에서는 폰 안 분석을 하지 않으므로
// 14MB짜리 .tflite 모델 파일과 네이티브 모듈을 웹 묶음에 넣지 않는다 (Expo Hosting 업로드가 실패했음, 11/28).
import type { DeviceModel, ModelInput } from './model';

export type Variant = { key: string; modelVersion: string; file: () => unknown };
/** 웹에는 모델 파일을 넣지 않는다 */
export const VARIANTS: readonly Variant[] = [];

export type ModelFallbackListener = (info: { from: string; to: string | null; message: string }) => void;
export function setModelFallbackListener(_cb: ModelFallbackListener | null) {}

export class TfliteScalpModel implements DeviceModel {
  readonly modelVersion = 'web-none';
  lastScalpProb: number | null = null;
  scalpThreshold = 0.15;
  async predict(_input: ModelInput): Promise<Record<string, number[]>> {
    throw new Error('웹에서는 두피 분석을 하지 않아요');
  }
}
