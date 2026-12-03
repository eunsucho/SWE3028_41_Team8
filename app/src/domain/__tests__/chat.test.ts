import { CHAT, randomChat } from '../chat';

test('방금 한 말은 바로 다시 나오지 않는다', () => {
  for (const last of CHAT) for (const r of [0, 0.5, 0.999]) {
    const next = randomChat(last, () => r);
    expect(CHAT).toContain(next);
    expect(next).not.toBe(last);
  }
});

test('말풍선 한 줄에 들어가는 길이', () => {
  for (const c of CHAT) expect(c.length).toBeLessThanOrEqual(18);
});
