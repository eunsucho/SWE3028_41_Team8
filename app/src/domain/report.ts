import { ITEM_LABEL, ITEM_ORDER, type Change, type ItemKey } from './items';

/** 마지막 글자에 받침이 있으면 '은', 없으면 '는'. 한글이 아니면 '는'. */
export function topicParticle(word: string): '은' | '는' {
  const last = word.charCodeAt(word.length - 1);
  if (last < 0xac00 || last > 0xd7a3) return '는';
  return (last - 0xac00) % 28 === 0 ? '는' : '은';
}

/** 마지막 글자에 받침이 있으면 '이', 없으면 '가'. 한글이 아니면 '가'. */
export function subjectParticle(word: string): '이' | '가' {
  return topicParticle(word) === '은' ? '이' : '가';
}

function names(changes: Partial<Record<string, Change>>, kind: Change): string[] {
  return ITEM_ORDER.filter((k) => changes[k] === kind).map((k: ItemKey) => ITEM_LABEL[k]);
}

/** 이름 목록 + 은/는. maxNames를 넘으면 '첫 이름 외 N개'로 줄인다. */
function subject(list: string[], maxNames: number): string {
  if (list.length > maxNames) return `${list[0]} 외 ${list.length - 1}개는`;
  return list.join(', ') + topicParticle(list[list.length - 1]);
}

/** 리포트 맨 위 한 줄 문장. 이전 기록과의 비교 결과로 만든다. */
export function buildHeadline(changes: Partial<Record<string, Change>>, hasPrevious: boolean): string {
  if (!hasPrevious) return '첫 기록이에요. 다음 촬영부터 변화를 비교해요';
  const better = names(changes, 'improved');
  const worse = names(changes, 'worsened');
  if (better.length && worse.length) return `${subject(better, 1)} 좋아지고, ${subject(worse, 1)} 나빠졌어요`;
  if (better.length) return `${subject(better, 2)} 좋아졌어요`;
  if (worse.length) return `${subject(worse, 2)} 나빠졌어요`;
  return '지난 기록과 비교해 큰 변화가 없어요';
}

export function countChanges(changes: Record<string, Change>): Record<Change, number> {
  const counts: Record<Change, number> = { improved: 0, worsened: 0, same: 0 };
  for (const c of Object.values(changes)) counts[c] += 1;
  return counts;
}
