// 비전팀 실제 모델 (TFLite). EXPO_PUBLIC_DEVICE_MODEL=tflite 일 때만 쓴다.
// 네이티브 모듈(react-native-fast-tflite)이라 Expo Go에서는 돌지 않는다 → 개발용 빌드 필요.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as jpeg from 'jpeg-js';
import type { TfliteModel } from 'react-native-fast-tflite';

import meta from '../../assets/models/ordinal_hairmix.json';
import { base64ToArrayBuffer } from '@/data/image';
import type { DeviceModel, ModelInput } from './model';
import { ANALYSIS_SIZE } from './quality';
import { litFill, MODEL_H, MODEL_W, modelCrop, outputToProbs, rgbaToModelInput } from './tfliteIO';

// 같은 가중치를 두 형식으로 넣었다 (11/24). 앞에서부터 쓰고, 불러오기·실행이 실패하면 다음 것으로 넘어간다.
// 비전팀 int8dyn은 폰(LiteRT 1.4.0)에서 실행이 실패했고, PC에서도 기본 커널 결과가 틀렸다 → assets/models/ordinal_hairmix.json "check"
const VARIANTS = [
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  { key: 'w8', modelVersion: meta.variants.w8.model_version, file: () => require('../../assets/models/ordinal_hairmix_w8.tflite') },
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  { key: 'fp32', modelVersion: meta.variants.fp32.model_version, file: () => require('../../assets/models/ordinal_hairmix_fp32.tflite') },
] as const;
type VariantKey = (typeof VARIANTS)[number]['key'];

/** 앞 형식이 실패해 다음 형식으로 넘어갈 때 알린다 (원인을 기기 없이 events 표에서 보려고) */
export type ModelFallbackListener = (info: { from: VariantKey; to: VariantKey | null; message: string }) => void;
let fallbackListener: ModelFallbackListener | null = null;
export function setModelFallbackListener(cb: ModelFallbackListener | null) {
  fallbackListener = cb;
}

export class TfliteScalpModel implements DeviceModel {
  /** 마지막으로 결과를 낸 형식. 분석 결과에 이 값이 기록된다 */
  modelVersion: string = VARIANTS[0].modelVersion;
  private loading = new Map<VariantKey, Promise<TfliteModel>>();
  /** 이 폰에서 실패한 형식은 앱을 다시 켤 때까지 건너뛴다 */
  private failed = new Set<VariantKey>();

  /** 처음 쓸 때 한 번만 불러온다. 네이티브 모듈과 모델 파일은 여기서만 require (Expo Go·Jest에서 안 건드리도록) */
  private load(variant: (typeof VARIANTS)[number]): Promise<TfliteModel> {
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
          const asset = await Asset.fromModule(variant.file()).downloadAsync();
          const url = asset.localUri ?? asset.uri;
          return await loadTensorflowModel({ url }, []);
        } catch (e) {
          throw new Error(`TFLite 모델(${variant.key})을 불러오지 못했어요 (Expo Go에서는 안 되고 개발용 빌드가 필요): ${(e as Error).message}`);
        }
      })();
      this.loading.set(variant.key, p);
      p.catch(() => this.loading.delete(variant.key)); // 다음 분석 때 다시 시도
    }
    return p;
  }

  private async run(input: Float32Array): Promise<Float32Array> {
    const errors: string[] = [];
    const usable = VARIANTS.filter((v) => !this.failed.has(v.key));
    // 모두 실패한 적이 있으면 처음부터 다시 해 본다
    const order = usable.length ? usable : VARIANTS;
    for (let i = 0; i < order.length; i++) {
      const v = order[i];
      try {
        const net = await this.load(v);
        const [output] = await net.run([input.buffer as ArrayBuffer]);
        this.modelVersion = v.modelVersion;
        return new Float32Array(output);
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
    const input = rgbaToModelInput(img.data, MODEL_W * MODEL_H);
    return outputToProbs(await this.run(input), meta.output.item_order);
  }
}
