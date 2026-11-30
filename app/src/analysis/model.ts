// 폰 안에서 도는 모델 자리. 비전팀 모델(ONNX 또는 TFLite)이 오면 MockDeviceModel 대신 같은 모양으로 끼운다.
import { ITEM_ORDER } from '@/domain/items';
import type { Crop } from './quality';

export type ModelInput = {
  /** 원본 사진 주소 (폰 안 파일) */
  uri: string;
  /** 렌즈 시야 크롭 (원본 픽셀 좌표). 모델은 이 영역만 보면 된다 */
  crop: Crop;
  /** 품질 검사용으로 줄인 회색조 사진. 가짜 모델이 "같은 사진 = 같은 결과"를 만들 때만 쓴다 */
  gray: ArrayLike<number>;
};

export interface DeviceModel {
  readonly modelVersion: string;
  /** 마지막 predict()의 두피 확률(0~1)과 두피로 보는 기준. 모델이 두피 값을 안 내면 없음 */
  readonly lastScalpProb?: number | null;
  readonly scalpThreshold?: number;
  /** 항목 키 → [정상, 경미, 중등도, 중증] 확률 */
  predict(input: ModelInput): Promise<Record<string, number[]>>;
}

/** 진짜 모델이 오기 전까지 쓰는 가짜 모델. 같은 사진이면 항상 같은 결과 */
export class MockDeviceModel implements DeviceModel {
  readonly modelVersion = 'device-mock-0.1';

  async predict({ gray }: ModelInput) {
    let h = 2166136261;
    for (let i = 0; i < gray.length; i += 7) h = Math.imul(h ^ gray[i], 16777619);
    let s = h >>> 0;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 2 ** 32;
    };
    const out: Record<string, number[]> = {};
    for (const key of ITEM_ORDER) {
      const center = rand() * 2.4;
      const raw = [0, 1, 2, 3].map((level) => Math.exp(-((level - center) ** 2) / 0.6));
      const total = raw.reduce((a, b) => a + b, 0);
      out[key] = raw.map((x) => x / total);
    }
    return out;
  }
}
