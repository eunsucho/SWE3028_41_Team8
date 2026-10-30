const DAY = 24 * 60 * 60 * 1000;

/** 날짜만 비교한 경과 일수 (오늘 = 0) */
export function daysSince(iso: string, now: Date = new Date()): number {
  const d = new Date(iso);
  const a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((b - a) / DAY));
}

/** 10월 30일 (목) */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  const w = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${w})`;
}

/** 머리 감은 지 몇 시간인지 → 화면 문구 */
export function washedLabel(hours: number | null): string {
  if (hours == null) return '감은 시간 모름';
  if (hours < 24) return `감은 지 ${hours}시간`;
  return `감은 지 ${Math.round(hours / 24)}일`;
}
