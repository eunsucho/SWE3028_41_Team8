import { FOCUS, newFocusTracker, pushSample, type FocusState } from '../focus';

/** 0.15초 간격으로 값을 넣고 마지막 상태 */
function run(values: number[], brightness = 0.5): FocusState {
  const tr = newFocusTracker();
  let st!: FocusState;
  values.forEach((v, i) => { st = pushSample(tr, { t: i * 150, sharpness: v, brightness }); });
  return st;
}
const hold = (v: number, n = 12) => Array(n).fill(v);

describe('초점 안내 (팀 현미경 실측: 선명 3000~5000)', () => {
  test('흐린 화면', () => {
    expect(run(hold(300)).level).toBe('blurry');
  });

  test('링을 돌려 선명해지면 "선명해요"', () => {
    const st = run([300, 800, 1500, 2500, 3500, 4200, ...hold(4300)]);
    expect(st.level).toBe('sharp');
    expect(st.meter).toBeGreaterThan(0.95);
  });

  test('처음부터 낮은 값만 보면 최고점 근처여도 "선명"이 아니다 (최소 기준)', () => {
    expect(run(hold(700)).level).not.toBe('sharp');
    expect(run(hold(700)).meter).toBeLessThan(0.5);
  });

  test('최고점을 지나쳐 흐려지면 "조금만 더" 또는 "흐림"', () => {
    const st = run([500, 2000, ...hold(4500, 8), ...hold(2200)]);
    expect(st.level).toBe('close');
    expect(run([500, 2000, ...hold(4500, 8), ...hold(600)]).level).toBe('blurry');
  });

  test('초점이 맞을 때 나오는 값(3000) 이상이면 최고점이 더 높았어도 "선명"', () => {
    expect(run([...hold(6000, 8), ...hold(3300)]).level).toBe('sharp');
  });

  test('같은 배율로 무늬가 적은 자리로 옮기면 몇 초 안에 그 자리 기준으로 "선명"', () => {
    const tr = newFocusTracker();
    let t = 0;
    for (let i = 0; i < 20; i++) pushSample(tr, { t: (t += 150), sharpness: 4500, brightness: 0.5 });
    let st!: FocusState;
    for (let i = 0; i < 40; i++) st = pushSample(tr, { t: (t += 150), sharpness: 2000, brightness: 0.5 }); // 6초
    expect(st.level).toBe('sharp');
  });

  test('값이 빨리 흔들려도 평균을 내서 상태가 깜빡이지 않는다', () => {
    const tr = newFocusTracker();
    [1000, 2500, 4000, ...hold(4200, 10)].forEach((v, i) => pushSample(tr, { t: i * 150, sharpness: v, brightness: 0.5 }));
    const levels: string[] = [];
    // 4200 근처에서 ±20% 출렁임
    [3500, 4800, 3400, 4900, 3600, 4700, 3500, 4800].forEach((v, i) => {
      levels.push(pushSample(tr, { t: (20 + i) * 150, sharpness: v, brightness: 0.5 }).level);
    });
    expect(new Set(levels)).toEqual(new Set(['sharp']));
  });

  test('너무 어둡거나 밝으면 그 안내가 먼저', () => {
    expect(run(hold(4000), 0.05).level).toBe('dark');
    expect(run(hold(4000), 0.97).level).toBe('bright');
  });

  test('오래된 최고점은 잊는다 (자리를 옮기면 다시 맞춤)', () => {
    const tr = newFocusTracker();
    pushSample(tr, { t: 0, sharpness: 9000, brightness: 0.5 });
    let st!: FocusState;
    for (let t = 150; t <= FOCUS.WINDOW_MS + 3000; t += 150) st = pushSample(tr, { t, sharpness: 2000, brightness: 0.5 });
    expect(st.peak).toBeLessThan(2100);
    expect(st.level).toBe('sharp');
  });
});
