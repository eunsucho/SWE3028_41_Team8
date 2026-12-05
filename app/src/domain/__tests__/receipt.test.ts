import { detailRows, receiptRows } from '../receipt';

const prev = { oil: 2.3, redness: 1.1, flake: 0.4, dandruff: 0.4, bump: 1.0, hair: 0 };

describe('receiptRows', () => {
  it('가장 눈에 띄는 증상이 맨 앞(마지막에 말하는 것)이고 시계 방향 순서는 그대로다', () => {
    expect(receiptRows(prev, { ...prev, redness: 2.8 }).map((r) => r.key)).toEqual(['redness', 'flake', 'dandruff', 'bump', 'hair', 'oil']);
  });
  it('눈에 띄는 것이 없으면 가장 많이 바뀐 것이 맨 앞이다', () => {
    const calm = { oil: 0.2, redness: 0.2, flake: 0.2, dandruff: 0.2, bump: 0.2, hair: 0.2 };
    expect(receiptRows({ ...calm, dandruff: 1.4 }, calm)[0]).toMatchObject({ key: 'dandruff', line: '지난번보다 비듬이 줄었어요' });
  });
  it('흔들림 기준보다 크게 바뀐 것만 줄었어요·늘었어요라고 말한다', () => {
    const rows = receiptRows(prev, { oil: 1.7, redness: 1.45, flake: 0.3, dandruff: 0.4, bump: 0.6, hair: 0.5 });
    const by = Object.fromEntries(rows.map((r) => [r.key, r]));
    expect(by.oil).toMatchObject({ line: '지난번보다 기름기가 줄었어요', before: 54, now: 66, delta: '+12', change: 'improved' });
    expect(by.redness).toMatchObject({ line: '붉은기가 늘었어요', delta: '−7' });
    expect(by.flake).toMatchObject({ line: '각질은 비슷해요', delta: null, grade: '양호' });
    expect(by.hair.line).toBe('탈모 징후가 늘었어요');
  });
  it('모두 비슷하면 마지막에 한마디로 묶는다', () => {
    const rows = receiptRows(prev, prev);
    expect(rows[0].line).toBe('모두 지난번과 비슷해요');
    expect(rows[1].line).toBe('붉은기는 비슷해요');
  });
  it('두 기록에 다 있는 증상만 비교한다', () => {
    expect(receiptRows({ ...prev, hair: undefined }, prev).map((r) => r.key)).not.toContain('hair');
    expect(receiptRows({}, prev)).toEqual([]);
  });
});

describe('detailRows', () => {
  it('지난 기록이 없으면 오늘 상태를 말하고 변화는 없다', () => {
    const rows = detailRows(null, prev);
    expect(rows[0]).toMatchObject({ key: 'oil', line: '기름기가 가장 많이 보여요', delta: null });
    expect(detailRows(null, { oil: 0.1, redness: 0.1, flake: 0.1 })[0].line).toBe('모두 양호해요');
  });
  it('지난번에 없던 증상도 빼지 않는다', () => {
    const rows = detailRows({ ...prev, hair: undefined }, { ...prev, oil: 1.7, hair: 1 });
    expect(rows).toHaveLength(6);
    expect(rows[0].line).toBe('지난번보다 기름기가 줄었어요');
    expect(rows.find((r) => r.key === 'hair')).toMatchObject({ change: 'same', now: 80 });
  });
});
