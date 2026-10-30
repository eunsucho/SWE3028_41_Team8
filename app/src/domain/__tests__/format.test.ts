import { daysSince, washedLabel } from '../format';

describe('daysSince', () => {
  const now = new Date(2026, 9, 30, 9, 0);
  it('같은 날이면 0', () => expect(daysSince(new Date(2026, 9, 30, 1, 0).toISOString(), now)).toBe(0));
  it('자정을 넘기면 하루로 센다', () => expect(daysSince(new Date(2026, 9, 29, 23, 50).toISOString(), now)).toBe(1));
  it('미래 시각은 0', () => expect(daysSince(new Date(2026, 10, 2).toISOString(), now)).toBe(0));
});

describe('washedLabel', () => {
  it('하루 미만은 시간', () => expect(washedLabel(9)).toBe('감은 지 9시간'));
  it('하루 이상은 일', () => expect(washedLabel(48)).toBe('감은 지 2일'));
  it('모르면 모름', () => expect(washedLabel(null)).toBe('감은 시간 모름'));
});
