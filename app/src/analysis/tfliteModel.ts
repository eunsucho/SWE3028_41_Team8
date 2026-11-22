// 비전팀 실제 모델 (TFLite). EXPO_PUBLIC_DEVICE_MODEL=tflite 일 때만 쓴다.
// 네이티브 모듈(react-native-fast-tflite)이라 Expo Go에서는 돌지 않는다 → 개발용 빌드 필요.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as jpeg from 'jpeg-js';
import type { TfliteModel } from 'react-native-fast-tflite';

import meta from '../../assets/models/ordinal_hairmix_int8dyn.json';
import { base64ToArrayBuffer } from '@/data/image';
import type { DeviceModel, ModelInput } from './model';
import { ANALYSIS_SIZE } from './quality';
import { litFill, MODEL_H, MODEL_W, modelCrop, outputToProbs, rgbaToModelInput } from './tfliteIO';

export class TfliteScalpModel implements DeviceModel {
  readonly modelVersion = meta.model_version;
  private loading: Promise<TfliteModel> | null = null;

  /** 처음 분석할 때 한 번만 불러온다. 네이티브 모듈과 모델 파일은 여기서만 require (Expo Go·Jest에서 안 건드리도록) */
  private load(): Promise<TfliteModel> {
    if (!this.loading) {
      this.loading = (async () => {
        try {
          // 맨 위 import로 두면 Expo Go(네이티브 모듈 없음)와 Jest(.tflite 못 읽음)에서 바로 깨진다
          /* eslint-disable @typescript-eslint/no-require-imports */
          const { loadTensorflowModel } = require('react-native-fast-tflite') as typeof import('react-native-fast-tflite');
          // fast-tflite 3.0.1(안드로이드)은 모델을 URL(path)로만 읽는다. 개발 빌드는 Metro의 http 주소라 되지만,
          // 혼자 도는 APK에서는 require가 스킴 없는 리소스 이름이라 실패한다 → expo-asset으로 폰 캐시에 꺼내 file:// 주소로 넘긴다
          const { Asset } = require('expo-asset') as typeof import('expo-asset');
          const asset = await Asset.fromModule(require('../../assets/models/ordinal_hairmix_int8dyn.tflite')).downloadAsync();
          const url = asset.localUri ?? asset.uri;
          return await loadTensorflowModel({ url }, []);
          /* eslint-enable @typescript-eslint/no-require-imports */
        } catch (e) {
          this.loading = null; // 다음 분석 때 다시 시도
          throw new Error(`TFLite 모델을 불러오지 못했어요 (Expo Go에서는 안 되고 개발용 빌드가 필요): ${(e as Error).message}`);
        }
      })();
    }
    return this.loading;
  }

  async predict({ uri, crop, gray }: ModelInput) {
    const net = await this.load();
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
    const [output] = await net.run([input.buffer as ArrayBuffer]);
    return outputToProbs(new Float32Array(output), meta.output.item_order);
  }
}
