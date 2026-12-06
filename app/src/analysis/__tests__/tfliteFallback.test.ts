// 모델 형식 넘어가기 (앞 형식이 실패하면 다음 형식). 앱은 지금 fp16 하나만 쓰지만 넘어가기 장치는 그대로 둔다.
// 네이티브 모듈·모델 파일은 가짜로 바꾼다 (jest.mock은 import보다 먼저 돈다)
import { setModelFallbackListener, TfliteScalpModel, VARIANTS } from '../tfliteModel';

const mockRuns: string[] = [];
const mockBehavior: Record<string, 'ok' | 'fail-run' | 'fail-load'> = {};

jest.mock('../../../assets/models/hairmix_p05_scalpaug_fp16.tflite', () => 'fp16', { virtual: true });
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
        // 'two'는 새 모델처럼 출력이 둘: [유형별 로짓 24칸, 두피 로짓 1칸]
        if (key === 'two') return [new Float32Array(24).fill(0.1).buffer, new Float32Array([-1.5]).buffer];
        return [new Float32Array(24).fill(0.25).buffer];
      },
    };
  },
}));

// 가짜 형식 둘 (a → b)
const A = { key: 'a', modelVersion: 'm-a', file: () => 'a' };
const B = { key: 'b', modelVersion: 'm-b', file: () => 'b' };
type Runner = { run(x: Float32Array): Promise<{ output: Float32Array; scalpLogit: number | null; variant: { key: string } }>; modelVersion: string };
const model = (variants = [A, B]) => new TfliteScalpModel(variants) as unknown as Runner;

beforeEach(() => {
  mockRuns.length = 0;
  for (const k of Object.keys(mockBehavior)) delete mockBehavior[k];
  setModelFallbackListener(null);
});

it('앱이 쓰는 형식은 fp16 하나이고 로짓 보정이 붙어 있다', () => {
  expect(VARIANTS.map((v) => v.key)).toEqual(['fp16']);
  expect(VARIANTS[0].logitCalibration?.types).toHaveLength(6);
  expect(VARIANTS[0].logitCalibration?.scalpThreshold).toBe(0.15);
  expect(VARIANTS[0].modelVersion).toMatch(/fp16$/);
});

it('앞 형식이 되면 그것만 쓴다', async () => {
  const m = model();
  const r = await m.run(new Float32Array(3));
  expect(mockRuns).toEqual(['a']);
  expect(r.variant.key).toBe('a');
  expect(m.modelVersion).toBe('m-a');
});

it('앞 형식 실행이 실패하면 다음으로 넘어가고, 다음부터는 바로 다음 것을 쓴다', async () => {
  mockBehavior.a = 'fail-run';
  const seen: unknown[] = [];
  setModelFallbackListener((info) => seen.push(info));
  const m = model();
  await m.run(new Float32Array(3));
  await m.run(new Float32Array(3));
  expect(mockRuns).toEqual(['a', 'b', 'b']);
  expect(m.modelVersion).toBe('m-b');
  expect(seen).toEqual([{ from: 'a', to: 'b', message: 'TFLite: Failed to run TFLite Model!' }]);
});

it('앞 형식 불러오기가 실패해도 다음으로 넘어간다', async () => {
  mockBehavior.a = 'fail-load';
  const m = model();
  await m.run(new Float32Array(3));
  expect(mockRuns).toEqual(['b']);
});

it('모두 실패하면 이유를 모두 담아 실패한다', async () => {
  mockBehavior.a = 'fail-run';
  mockBehavior.b = 'fail-run';
  await expect(model().run(new Float32Array(3))).rejects.toThrow(/a: .*b: /);
});

it('형식이 하나뿐이어도 실패하면 이유를 담아 던진다', async () => {
  mockBehavior.a = 'fail-run';
  await expect(model([A]).run(new Float32Array(3))).rejects.toThrow(/a: /);
});

it('출력이 둘이면 유형별 로짓과 두피 로짓을 가려서 읽는다', async () => {
  const r = await model([{ key: 'two', modelVersion: 'm-two', file: () => 'two' }]).run(new Float32Array(3));
  expect(r.output).toHaveLength(24);
  expect(r.scalpLogit).toBeCloseTo(-1.5, 6);
});

it('출력이 하나뿐이면 두피 로짓은 없다 (null → 두피 판정으로 막지 않는다)', async () => {
  const r = await model().run(new Float32Array(3));
  expect(r.output).toHaveLength(24);
  expect(r.scalpLogit).toBeNull();
});
