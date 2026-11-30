// 비전팀 실제 모델 (TFLite). EXPO_PUBLIC_DEVICE_MODEL=tflite 일 때만 쓴다.
// 네이티브 모듈(react-native-fast-tflite)이라 Expo Go에서는 돌지 않는다 → 개발용 빌드 필요.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as jpeg from 'jpeg-js';
import type { TfliteModel } from 'react-native-fast-tflite';

import calib from '../../assets/models/hairmix_p05_scalpaug_calib.json';
import meta from '../../assets/models/ordinal_hairmix.json';
import { base64ToArrayBuffer } from '@/data/image';
import type { DeviceModel, ModelInput } from './model';
import { ANALYSIS_SIZE } from './quality';
import { SCALP_THRESHOLD, sigmoid } from './scalp';
import { litFill, logitsToProbs, type LogitCalibration, MODEL_H, MODEL_W, modelCrop, outputToProbs, shadesOfGrayInput } from './tfliteIO';

// 앱이 쓰는 모델: hairmix_p0.5_scalpaug fp16 (assets/models/ordinal_hairmix.json).
// 출력이 확률이 아니라 로짓이라서 보정 softmax를 한다 (calib.json). 형식이 둘 이상이면 앞에서부터 쓰고, 불러오기·실행이 실패하면 다음 것으로 넘어간다.
export const VARIANTS: readonly Variant[] = [
  {
    key: 'fp16',
    modelVersion: meta.variants.fp16.model_version,
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    file: () => require('../../assets/models/hairmix_p05_scalpaug_fp16.tflite'),
    logitCalibration: { calib: calib as LogitCalibration, types: calib.types, scalpThreshold: calib.scalp_threshold },
  },
];
/** 형식 하나: 같은 가중치의 한 파일. 성능 실험(benchmark.ts)이 다른 모델 파일을 넣어 볼 수 있게 열어 둔다 */
export type Variant = {
  key: string;
  modelVersion: string;
  file: () => unknown;
  /** 있으면 이 모델의 출력 0은 확률이 아니라 로짓이다 → 보정 softmax로 확률을 만든다 (hairmix_p0.5_scalpaug). scalpThreshold = 두피로 보는 확률 기준 */
  logitCalibration?: { calib: LogitCalibration; types: readonly string[]; scalpThreshold?: number };
};
type VariantKey = string;

/** 앞 형식이 실패해 다음 형식으로 넘어갈 때 알린다 (원인을 기기 없이 events 표에서 보려고) */
export type ModelFallbackListener = (info: { from: VariantKey; to: VariantKey | null; message: string }) => void;
let fallbackListener: ModelFallbackListener | null = null;
export function setModelFallbackListener(cb: ModelFallbackListener | null) {
  fallbackListener = cb;
}

/** 마지막 predict()의 구간별 시간 (ms). 성능 실험이 읽는다 */
export type PredictTiming = { preprocessMs: number; inferMs: number; postprocessMs: number };
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export class TfliteScalpModel implements DeviceModel {
  constructor(private readonly variants: readonly Variant[] = VARIANTS) {
    this.modelVersion = variants[0].modelVersion;
    this.scalpThreshold = variants[0].logitCalibration?.scalpThreshold ?? SCALP_THRESHOLD;
  }
  /** 마지막으로 결과를 낸 형식. 분석 결과에 이 값이 기록된다 */
  modelVersion: string;
  /** 마지막 predict()의 전처리·추론·후처리 시간 */
  lastTiming: PredictTiming | null = null;
  /** 마지막 predict()의 두피 확률 (출력 1의 sigmoid). 모델이 안 내면 null */
  lastScalpProb: number | null = null;
  /** 두피로 보는 기준 (마지막으로 쓴 형식의 보정 파일 값) */
  scalpThreshold: number;
  private loading = new Map<VariantKey, Promise<TfliteModel>>();
  /** 이 폰에서 실패한 형식은 앱을 다시 켤 때까지 건너뛴다 */
  private failed = new Set<VariantKey>();

  /** 처음 쓸 때 한 번만 불러온다. 네이티브 모듈과 모델 파일은 여기서만 require (Expo Go·Jest에서 안 건드리도록) */
  private load(variant: Variant): Promise<TfliteModel> {
    let p = this.loading.get(variant.key);
    if (!p) {
      p = (async () => {
        try {
          // 맨 위 import로 두면 Expo Go(네이티브 모듈 없음)와 Jest(.tflite 못 읽음)에서 바로 깨진다
          /* eslint-disable @typescript-eslint/no-require-imports */
          const { loadTensorflowModel } = require('react-native-fast-tflite') as typeof import('react-native-fast-tflite');
          // fast-tflite 3.0.1(안드로이드)은 모델을 URL(path)로만 읽는다. 개발 빌드는 Metro의 http 주소라 되지만,
          // 혼자 도는 APK에서는 require가 스킴 없는 리소스 이름이라 실패한다 → expo-asset으로 폰 캐시에 꺼내 file:// 주소로 넘긴다
          const { Asset } = require('expo-asset') as typeof import('expo-asset');
          /* eslint-enable @typescript-eslint/no-require-imports */
          const asset = await Asset.fromModule(variant.file() as number).downloadAsync();
          const url = asset.localUri ?? asset.uri;
          return await loadTensorflowModel({ url }, []);
        } catch (e) {
          throw new Error(`TFLite 모델(${variant.key})을 불러오지 못했어요 (Expo Go에서 불가, 개발용 빌드가 필요해요): ${(e as Error).message}`);
        }
      })();
      this.loading.set(variant.key, p);
      p.catch(() => this.loading.delete(variant.key)); // 다음 분석 때 다시 시도
    }
    return p;
  }

  private inferMs = 0;

  private async run(input: Float32Array): Promise<{ output: Float32Array; scalpLogit: number | null; variant: Variant }> {
    const errors: string[] = [];
    const usable = this.variants.filter((v) => !this.failed.has(v.key));
    // 모두 실패한 적이 있으면 처음부터 다시 해 본다
    const order = usable.length ? usable : this.variants;
    for (let i = 0; i < order.length; i++) {
      const v = order[i];
      try {
        const net = await this.load(v);
        const t0 = nowMs();
        const outs = await net.run([input.buffer as ArrayBuffer]);
        this.inferMs = nowMs() - t0;
        this.modelVersion = v.modelVersion;
        // 출력 둘이면 [유형별 로짓 24칸, 두피 로짓 1칸]. 칸 수로 가려서 순서가 바뀌어도 읽는다
        const arrays = outs.map((o) => new Float32Array(o));
        const severity = arrays.find((a) => a.length !== 1) ?? arrays[0];
        const scalp = arrays.find((a) => a.length === 1);
        return { output: severity, scalpLogit: scalp ? scalp[0] : null, variant: v };
      } catch (e) {
        const message = (e as Error).message ?? String(e);
        errors.push(`${v.key}: ${message}`);
        this.failed.add(v.key);
        fallbackListener?.({ from: v.key, to: order[i + 1]?.key ?? null, message });
      }
    }
    throw new Error(errors.join(' / '));
  }

  async predict({ uri, crop, gray }: ModelInput) {
    const tStart = nowMs();
    const rect = modelCrop(crop, litFill(gray, ANALYSIS_SIZE));
    const rendered = await ImageManipulator.manipulate(uri)
      .crop({ originX: rect.x, originY: rect.y, width: rect.width, height: rect.height })
      .resize({ width: MODEL_W, height: MODEL_H })
      .renderAsync();
    const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 1, base64: true });
    const img = jpeg.decode(new Uint8Array(base64ToArrayBuffer(saved.base64!)), { useTArray: true, formatAsRGBA: true });
    if (img.width !== MODEL_W || img.height !== MODEL_H) {
      throw new Error(`model input is ${img.width}×${img.height}, expected ${MODEL_W}×${MODEL_H}`);
    }
    const input = shadesOfGrayInput(img.data, MODEL_W * MODEL_H); // 새 모델은 조명 보정(shades_of_gray)한 사진으로 학습했다
    const tRun = nowMs();
    const { output, scalpLogit, variant } = await this.run(input);
    this.lastScalpProb = scalpLogit == null ? null : sigmoid(scalpLogit);
    this.scalpThreshold = variant.logitCalibration?.scalpThreshold ?? SCALP_THRESHOLD;
    const tPost = nowMs();
    const lc = variant.logitCalibration;
    const probs = lc ? logitsToProbs(output, meta.output.item_order, lc.types, lc.calib) : outputToProbs(output, meta.output.item_order);
    // 추론 구간(run) 안에는 처음 한 번의 모델 불러오기가 들어 있을 수 있어서, 순수 추론은 net.run만 따로 잰 값을 쓴다
    this.lastTiming = { preprocessMs: tRun - tStart, inferMs: this.inferMs, postprocessMs: nowMs() - tPost };
    return probs;
  }
}
