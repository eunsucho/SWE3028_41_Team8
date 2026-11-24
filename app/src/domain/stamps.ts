// 기록 도장: 찍은 날마다 그날 결과 캐릭터를 도장처럼 찍는다 (홈 이번 주 줄, 해보기 달력)
import type { Observation } from '@/data/types';
import { addDays, parseLocalDate, toLocalDateString } from './experiment';

/** 날짜(YYYY-MM-DD, 폰 시간) → 그날 마지막으로 분석이 끝난 기록 */
export function stampsByDay(observations: Observation[]): Map<string, Observation> {
  const map = new Map<string, Observation>();
  for (const o of observations) {
    if (o.status !== 'done' || !o.result) continue;
    const day = toLocalDateString(new Date(o.created_at));
    const had = map.get(day);
    if (!had || had.created_at < o.created_at) map.set(day, o);
  }
  return map;
}

/** 이번 주 월요일부터 일요일까지 */
export function weekDays(now: Date = new Date()): Date[] {
  const monday = addDays(now, -((now.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export type CalendarCell = { date: Date; ymd: string; inRange: boolean } | null;

/** start~end(YYYY-MM-DD)를 월요일 시작 주 단위 칸으로. 첫 주 앞과 마지막 주 뒤는 빈 칸(null) */
export function calendarCells(start: string, end: string): CalendarCell[] {
  const s = parseLocalDate(start);
  const e = parseLocalDate(end);
  const lead = (s.getDay() + 6) % 7;
  const cells: CalendarCell[] = Array.from({ length: lead }, () => null);
  for (let d = s; d <= e; d = addDays(d, 1)) cells.push({ date: d, ymd: toLocalDateString(d), inRange: true });
  while (cells.length % 7) cells.push(null);
  return cells;
}

export const WEEK_MON = ['월', '화', '수', '목', '금', '토', '일'] as const;
