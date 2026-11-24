import type { Observation } from '@/data/types';
import { calendarCells, stampsByDay, weekDays } from '../stamps';

const obs = (id: string, created_at: string, status: Observation['status'] = 'done') =>
  ({ id, created_at, status, result: status === 'done' ? { scalp_type: 'oily' } : null }) as unknown as Observation;

describe('stampsByDay', () => {
  it('같은 날은 마지막 분석 기록 하나, 실패·분석 중은 뺀다', () => {
    const m = stampsByDay([
      obs('a', new Date(2026, 10, 24, 9).toISOString()),
      obs('b', new Date(2026, 10, 24, 21).toISOString()),
      obs('c', new Date(2026, 10, 25, 9).toISOString(), 'error'),
    ]);
    expect([...m.keys()]).toEqual(['2026-11-24']);
    expect(m.get('2026-11-24')?.id).toBe('b');
  });
});

describe('weekDays', () => {
  it('월요일부터 7일 (일요일이면 지난 월요일부터)', () => {
    const sun = new Date(2026, 10, 29);
    const days = weekDays(sun);
    expect(days).toHaveLength(7);
    expect(days[0].getDay()).toBe(1);
    expect(days[0].getDate()).toBe(23);
    expect(days[6].getDate()).toBe(29);
  });
});

describe('calendarCells', () => {
  it('수요일 시작 4주: 앞 이틀 빈칸, 7칸 단위', () => {
    const cells = calendarCells('2026-11-25', '2026-12-22');
    expect(cells.length % 7).toBe(0);
    expect(cells.slice(0, 2)).toEqual([null, null]);
    expect(cells[2]?.ymd).toBe('2026-11-25');
    expect(cells.filter(Boolean)).toHaveLength(28);
  });
});
