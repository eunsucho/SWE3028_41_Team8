// 두 번째 촬영부터 보여 주는 영수증(components/result/Receipt): 지난번과 오늘을 한 가지씩 비교하는 순서와 말.
import { josa, NOUN } from './firstTrial';
import { judgeChange } from './judge';
import { RECORD_THRESHOLD } from './scalpDegree';
import { deltaLabel, DISPLAY_SYMPTOMS, symptomScore, topSymptom, verdictOf, type DisplayKey, type DisplayScores } from './symptoms';

export type ReceiptRow = {
  key: DisplayKey;
  label: string;
  /** 40~100점 */
  before: number;
  now: number;
  change: ReturnType<typeof judgeChange>;
  /** "+8" · "−7". 비슷하면 null */
  delta: string | null;
  grade: string;
  line: string;
};

/** 도형으로 그릴 수 있는 가장 적은 증상 수. 이보다 적으면 영수증 대신 상세로 간다 */
export const RECEIPT_MIN = 3;

/**
 * 육각형 꼭짓점 순서(맨 위부터 시계 방향). 두 기록에 다 있는 증상만.
 * 말하는 순서는 거꾸로라서 첫 줄에 가장 신경 쓸 증상을 놓는다: 오늘 가장 눈에 띄는 것, 없으면 가장 많이 바뀐 것.
 */
export function receiptRows(prev: DisplayScores, now: DisplayScores): ReceiptRow[] {
  const list = DISPLAY_SYMPTOMS.filter((sy) => prev[sy.key] != null && now[sy.key] != null);
  if (!list.length) return [];
  const gap = (k: DisplayKey) => Math.abs((now[k] ?? 0) - (prev[k] ?? 0));
  const main = topSymptom(now)?.key ?? [...list].sort((a, b) => gap(b.key) - gap(a.key))[0].key;
  const start = Math.max(0, list.findIndex((sy) => sy.key === main));
  const rows = [...list.slice(start), ...list.slice(0, start)].map((sy): ReceiptRow => {
    const b = prev[sy.key] ?? 0;
    const n = now[sy.key] ?? 0;
    const change = judgeChange(b, n, RECORD_THRESHOLD);
    return {
      key: sy.key, label: sy.label, before: symptomScore(b), now: symptomScore(n), change, delta: deltaLabel(b, n), grade: verdictOf(n),
      line: change === 'same' ? `${josa(sy.label, '은', '는')} 비슷해요` : `${josa(NOUN[sy.key], '이', '가')} ${change === 'improved' ? '줄었어요' : '늘었어요'}`,
    };
  });
  if (rows.every((r) => r.change === 'same')) rows[0].line = '모두 지난번과 비슷해요';
  else if (rows[0].change !== 'same') rows[0].line = `지난번보다 ${rows[0].line}`;
  return rows;
}

/** 상세 화면: 오늘 있는 증상을 모두. 지난번 값이 없는 증상은 비교하지 않고, 지난 기록이 아예 없으면 첫 줄은 오늘 상태를 말한다 */
export function detailRows(prev: DisplayScores | null, now: DisplayScores): ReceiptRow[] {
  const rows = receiptRows({ ...now, ...Object.fromEntries(Object.entries(prev ?? {}).filter(([, v]) => v != null)) }, now);
  if (!prev && rows.length) rows[0].line = topSymptom(now) ? `${josa(NOUN[rows[0].key], '이', '가')} 가장 많이 보여요` : '모두 양호해요';
  return rows;
}
