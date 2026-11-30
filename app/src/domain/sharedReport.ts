// 손님 웹 리포트(S3) 화면 값: 공유 리포트 → 한 줄 제목·비교할 두 기록·방문별 주목 증상 단계.
// 비교 기준은 "처음 방문". 흔들림 기준(RECORD_THRESHOLD)보다 작은 변화는 말하지 않는다.
import type { SharedReport, SharedVisit } from '@/data/sharedReport';

import { formatShortDate } from './experiment';
import { degreeLevel, typeDegrees } from './scalpDegree';
import type { ScalpType } from './scalpType';
import { displayDegrees, focusOf, SYMPTOM, symptomDegrees, symptomHeadline, todayHeadline, type DisplayScores, type SymptomKey } from './symptoms';

export const LEVEL_SHORT = ['양호', '주의', '관리 필요', '집중 관리'] as const;

export type SharedSummary = {
  type: ScalpType;
  title: string;
  current: SharedVisit;
  first: SharedVisit | null; // 방문이 한 번뿐이면 null
  deg: DisplayScores;
  firstDeg: DisplayScores | null;
  focus: SymptomKey;
  history: { id: string; date: string; level: number | null }[];
  nextVisit: string | null; // '12/19 (금)'
};

export function summarizeShared(r: SharedReport): SharedSummary {
  const visits = [...r.visits].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const current = visits[visits.length - 1];
  const first = visits.length > 1 ? visits[0] : null;
  const type: ScalpType = current.result?.scalp_type ?? 'normal';
  const deg = displayDegrees(current.result);
  const firstDeg = first ? displayDegrees(first.result) : null;
  const title = first
    ? symptomHeadline(typeDegrees(first.result?.items), typeDegrees(current.result?.items), undefined, '처음')
    : todayHeadline(deg).title.replace('\n', ' ');
  const focus = focusOf(type)[0];
  const history = visits.map((v) => {
    const d = symptomDegrees(v.result)[focus];
    return { id: v.id, date: formatShortDate(new Date(v.created_at)), level: d == null ? null : degreeLevel(d) };
  });
  return { type, title, current, first, deg, firstDeg, focus, history, nextVisit: r.next_visit_on ? nextVisitLabel(r.next_visit_on) : null };
}

/** 'YYYY-MM-DD' → '12/19 (금)' (현지 날짜로) */
export function nextVisitLabel(ymd: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return `${d.getMonth() + 1}/${d.getDate()} (${'일월화수목금토'[d.getDay()]})`;
}

/** 'OO헤어 · 지수 디자이너가 보냈어요' */
export function senderLine(r: Pick<SharedReport, 'salon_name' | 'designer_name'>): string {
  return r.designer_name ? `${r.salon_name} · ${r.designer_name} 디자이너가 보냈어요` : `${r.salon_name}에서 보냈어요`;
}

export function focusLabel(k: SymptomKey): string {
  return SYMPTOM[k].label;
}
