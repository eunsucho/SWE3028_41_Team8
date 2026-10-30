// 태그 인사이트: "음주 표시한 날은 피지가 평소보다 심했어요"
// 인과가 아니라 같이 나타난 경향이다. 화면에서도 그렇게 말한다.
import type { Observation } from '@/data/types';
import { scoresOf } from './experiment';
import { ITEM_LABEL, ITEM_ORDER, type ItemKey } from './items';
import { subjectParticle } from './report';

/** 양쪽 모두 최소 이만큼 기록이 있어야 말한다 */
export const MIN_EACH = 2;
/** 평균 차이가 이 단계 이상일 때만 말한다 */
export const MIN_DIFF = 0.5;

export type TagInsight = {
  tag: string;
  item: ItemKey;
  /** 태그 있는 날 평균 - 없는 날 평균 (양수 = 심했음) */
  diff: number;
  withMean: number;
  withoutMean: number;
  withCount: number;
  withoutCount: number;
};

export function tagInsights(observations: Observation[], minEach = MIN_EACH, minDiff = MIN_DIFF): TagInsight[] {
  const done = observations.filter((o) => o.status === 'done' && o.result);
  const tags = [...new Set(done.flatMap((o) => o.tags))];
  const out: TagInsight[] = [];

  for (const tag of tags) {
    const withTag = done.filter((o) => o.tags.includes(tag)).map((o) => scoresOf(o.result));
    const without = done.filter((o) => !o.tags.includes(tag)).map((o) => scoresOf(o.result));
    if (withTag.length < minEach || without.length < minEach) continue;

    let best: TagInsight | null = null;
    for (const item of ITEM_ORDER) {
      const a = mean(withTag.map((s) => s[item]));
      const b = mean(without.map((s) => s[item]));
      if (a == null || b == null) continue;
      const diff = Math.round((a - b) * 1e6) / 1e6;
      if (Math.abs(diff) < minDiff) continue;
      if (!best || Math.abs(diff) > Math.abs(best.diff)) {
        best = { tag, item, diff, withMean: a, withoutMean: b, withCount: withTag.length, withoutCount: without.length };
      }
    }
    if (best) out.push(best);
  }
  return out.sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff));
}

export function insightSentence(i: TagInsight): string {
  const label = ITEM_LABEL[i.item];
  return `'${i.tag}' 표시한 날은 ${label}${subjectParticle(label)} 평소보다 ${i.diff > 0 ? '심했어요' : '덜했어요'}`;
}

function mean(values: (number | undefined)[]): number | null {
  const v = values.filter((x): x is number => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
