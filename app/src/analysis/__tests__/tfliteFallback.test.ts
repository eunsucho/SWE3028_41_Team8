// 모델 두 형식(w8 → fp32) 넘어가기. 네이티브 모듈·모델 파일은 가짜로 바꾼다 (jest.mock은 import보다 먼저 돈다)
import { setModelFallbackListener, TfliteScalpModel } from '../tfliteModel';

const mockRuns: string[] = [];
const mockBehavior: Record<string, 'ok' | 'fail-run' | 'fail-load'> = {};

jest.mock('../../../assets/models/ordinal_hairmix_w8.tflite', () => 'w8', { virtual: true });
jest.mock('../../../assets/models/ordinal_hairmix_fp32.tflite', () => 'fp32', { virtual: true });
jest.mock('expo-asset', () => ({
  Asset: { fromModule: (m: string) => ({ downloadAsync: async () => ({ localUri: `file:///${m}` }) }) },
}));
jest.mock('react-native-fast-tflite', () => ({
  loadTensorflowModel: async ({ url }: { url: string }) => {
    const key = url.replace('file:///', '');
    if (mockBehavior[key] === 'fail-load') throw new Error(`${key} load broken`);
    return {
      run: async () => {
        mockRuns.push(key);
        if (mockBehavior[key] === 'fail-run') throw new Error('TFLite: Failed to run TFLite Model!');
        return [new Float32Array(24).fill(0.25).buffer];
      },
    };
  },
}));

const model = () => new TfliteScalpModel() as unknown as { run(x: Float32Array): Promise<Float32Array>; modelVersion: string };

beforeEach(() => {
  mockRuns.length = 0;
  for (const k of Object.keys(mockBehavior)) delete mockBehavior[k];
  setModelFallbackListener(null);
});

it('w8가 되면 w8만 쓴다', async () => {
  const m = model();
  await m.run(new Float32Array(3));
  expect(mockRuns).toEqual(['w8']);
  expect(m.modelVersion).toMatch(/-w8$/);
});

it('w8 실행이 실패하면 fp32로 넘어가고, 다음부터는 바로 fp32를 쓴다', async () => {
  mockBehavior.w8 = 'fail-run';
  const seen: unknown[] = [];
  setModelFallbackListener((info) => seen.push(info));
  const m = model();
  await m.run(new Float32Array(3));
  await m.run(new Float32Array(3));
  expect(mockRuns).toEqual(['w8', 'fp32', 'fp32']);
  expect(m.modelVersion).toMatch(/-fp32$/);
  expect(seen).toEqual([{ from: 'w8', to: 'fp32', message: 'TFLite: Failed to run TFLite Model!' }]);
});

it('w8 불러오기가 실패해도 fp32로 넘어간다', async () => {
  mockBehavior.w8 = 'fail-load';
  const m = model();
  await m.run(new Float32Array(3));
  expect(mockRuns).toEqual(['fp32']);
});

it('둘 다 실패하면 두 이유를 모두 담아 실패한다', async () => {
  mockBehavior.w8 = 'fail-run';
  mockBehavior.fp32 = 'fail-run';
  await expect(model().run(new Float32Array(3))).rejects.toThrow(/w8: .*fp32: /);
});
