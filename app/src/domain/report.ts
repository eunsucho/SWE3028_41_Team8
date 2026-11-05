import type { AnalysisResult, Change } from './items';
import { COMPARE_TYPES, TYPE_NAME, typeChanges } from './scalpDegree';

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
  return COMPARE_TYPES.filter((k) => changes[k] === kind).map((k) => TYPE_NAME[k]);
}

/** 이름 목록 + 은/는. maxNames를 넘으면 '첫 이름 외 N개'로 줄인다. */
function subject(list: string[], maxNames: number): string {
  if (list.length > maxNames) return `${list[0]} 외 ${list.length - 1}개는`;
  return list.join(', ') + topicParticle(list[list.length - 1]);
}

/** 리포트 맨 위 한 줄 문장. 두피 타입별 비교 결과(typeChanges)로 만든다. */
export function buildHeadline(changes: Partial<Record<string, Change>>, hasPrevious: boolean): string {
  if (!hasPrevious) return '첫 기록이에요. 다음 촬영부터 변화를 비교해요';
  const better = names(changes, 'improved');
  const worse = names(changes, 'worsened');
  if (better.length && worse.length) return `${subject(better, 1)} 좋아지고, ${subject(worse, 1)} 나빠졌어요`;
  if (better.length) return `${subject(better, 2)} 좋아졌어요`;
  if (worse.length) return `${subject(worse, 2)} 나빠졌어요`;
  return '지난 기록과 비교해 큰 변화가 없어요';
}

/** 기록 목록·홈에 쓰는 한 줄. prev는 직전 기록의 결과 (목록에 없으면 비교 없이) */
export function recordHeadline(o: { result: AnalysisResult | null; prev_observation_id: string | null }, prev: AnalysisResult | null | undefined): string {
  return buildHeadline(typeChanges(o.result, prev), Boolean(o.prev_observation_id));
}

export function countChanges(changes: Record<string, Change>): Record<Change, number> {
  const counts: Record<Change, number> = { improved: 0, worsened: 0, same: 0 };
  for (const c of Object.values(changes)) counts[c] += 1;
  return counts;
}

// ───────────── 사진 상태·판단 확신 (결과를 얼마나 믿을지 판단 근거) ─────────────

export type Trust = { photo: string; confidence: string; level: 'good' | 'fair' | 'low' };

/**
 * 서버 품질 값(0~1)과 확신도를 말로. 기준: 초점 0.5↑ 선명, 0.3↑ 보통 / 밝기 0.3~0.8 적당 / 확신 0.6↑ 높음, 0.4↑ 보통.
 */
export function describeTrust(quality: { focus: number; brightness: number } | null | undefined, confidence: number | null | undefined): Trust {
  const focus = quality?.focus ?? 0;
  const bright = quality?.brightness ?? 0.5;
  const sharp = focus >= 0.5 ? '선명' : focus >= 0.3 ? '조금 흐림' : '흐림';
  const light = bright < 0.3 ? '어두움' : bright > 0.8 ? '밝음' : '밝기 적당';
  const conf = confidence ?? 0;
  const confidenceText = conf >= 0.6 ? '높음' : conf >= 0.4 ? '보통' : '낮음';
  const score = (focus >= 0.5 ? 1 : focus >= 0.3 ? 0.5 : 0) + (light === '밝기 적당' ? 1 : 0) + (conf >= 0.6 ? 1 : conf >= 0.4 ? 0.5 : 0);
  return { photo: `${sharp} · ${light}`, confidence: confidenceText, level: score >= 2.5 ? 'good' : score >= 1.5 ? 'fair' : 'low' };
}
