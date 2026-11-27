// 첫 체험 흐름 (Figma 16번 '첫 체험 흐름', 2026-11-25):
// 고민 고르기 → 첫 촬영 → 유형 + 고민을 사진으로 확인 → 지금 쓰는 샴푸 → 성분 궁합 → 해보기 시작.
// 화면과 무관한 규칙만 여기 둔다 (테스트: __tests__/firstTrial.test.ts).
import { degreeLevel } from './scalpDegree';
import { isNoticeable, SYMPTOMS, type SymptomKey, type SymptomScores } from './symptoms';

export type ConcernKey = 'oil' | 'redness' | 'flake' | 'hair' | 'none';

/** 고민 휠 순서 (가운데에서 시작할 항목 = 'oil') */
export const CONCERNS: { key: ConcernKey; label: string; symptoms: SymptomKey[]; word: string }[] = [
  { key: 'none', label: '딱히 없어요', symptoms: [], word: '' },
  { key: 'flake', label: '각질·비듬이 보여요', symptoms: ['flake', 'dandruff'], word: '각질·비듬' },
  { key: 'oil', label: '기름기가 금방 올라와요', symptoms: ['oil'], word: '기름기' },
  { key: 'redness', label: '가렵거나 붉어요', symptoms: ['redness'], word: '붉은기' },
  { key: 'hair', label: '머리카락이 빠지는 게 걱정돼요', symptoms: [], word: '머리카락 빠짐' },
];
export const concernOf = (key: string | null | undefined) => CONCERNS.find((c) => c.key === key) ?? null;

/**
 * 첫 결과에서 고른 고민을 사진 근거로 답한다. 'none'이면 null.
 * 머리카락 빠짐은 사진 한 장으로 판단하지 않는다고 말한다 (의료 판단처럼 보이지 않게).
 */
export function concernCheck(key: string | null | undefined, deg: SymptomScores): { title: string; body: string; level: number | null } | null {
  const c = concernOf(key);
  if (!c || c.key === 'none') return null;
  if (!c.symptoms.length) {
    return { title: `고민하신 ${c.word}`, body: '빠지는 양은 사진 한 장으로 판단하지 않아요. 같은 자리를 꾸준히 찍어 비교해요. 갑자기 많이 빠지면 피부과 상담을 권해요.', level: null };
  }
  const d = Math.max(...c.symptoms.map((s) => deg[s] ?? 0));
  const level = degreeLevel(d);
  const body = level === 0 ? '사진에서는 걱정보다 괜찮아요.' : level === 1 ? '사진에서도 조금 보여요.' : '사진에서도 꽤 보여요.';
  return { title: `고민하신 ${c.word}`, body, level };
}

export type MatchVerdict = 'good' | 'ok' | 'poor';
export const VERDICT_TITLE: Record<MatchVerdict, string> = { good: '잘 맞아요', ok: '보통이에요', poor: '잘 안 맞을 수 있어요' };

/** 내 두피에서 신경 쓸 증상 = 사진에서 보이는 증상 + 고른 고민 */
export function mySymptoms(deg: SymptomScores, concern: string | null | undefined): SymptomKey[] {
  const set = new Set<SymptomKey>(SYMPTOMS.filter((s) => isNoticeable(deg[s.key])).map((s) => s.key));
  for (const s of concernOf(concern)?.symptoms ?? []) set.add(s);
  return [...set];
}

/**
 * 성분으로 본 샴푸 궁합 (숫자 점수는 쓰지 않는다: 성분이 들었는지만 알기 때문).
 * - 도움: 제품의 도움 성분 중 내 유형 추천 성분
 * - 주의: 제품의 주의 성분 중 내가 신경 쓸 증상(mine)에 걸리는 것
 * - 판정: 주의 2개 이상이거나, 주의가 있고 도움이 없으면 'poor' / 도움이 있고 주의가 없으면 'good' / 나머지 'ok'
 */
export function shampooMatch(
  product: { look: string[]; caution: string[] },
  recommended: string[],
  cautionSymptoms: (key: string) => SymptomKey[],
  mine: SymptomKey[],
): { verdict: MatchVerdict; helpful: string[]; risky: string[] } {
  const helpful = product.look.filter((k) => recommended.includes(k));
  const risky = product.caution.filter((k) => cautionSymptoms(k).some((s) => mine.includes(s)));
  const verdict: MatchVerdict = risky.length >= 2 || (risky.length >= 1 && helpful.length === 0) ? 'poor' : helpful.length >= 1 && risky.length === 0 ? 'good' : 'ok';
  return { verdict, helpful, risky };
}

/** "지성이에요", "양호예요" (받침에 따라) */
export function itsA(word: string): string {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return `${word}${c >= 0 && c <= 11171 && c % 28 !== 0 ? '이에요' : '예요'}`;
}

// ───────────── 고민 기준 궁합 (성분 사전 v0.3, docs/research/ingredients-1125/README.md 4장) ─────────────

export type ConcernVerdict = 'good' | 'missing' | 'irritant' | 'clear' | 'none';
export const CONCERN_VERDICT_TITLE: Record<ConcernVerdict, string> = {
  good: '잘 맞아요',
  missing: '맞는 성분이 없어요',
  irritant: '자극이 될 수 있어요',
  clear: '걸리는 자극 성분은 없어요',
  none: '성분으로는 판단하지 않아요',
};

type ConcernLike = {
  judge: 'help' | 'avoid' | 'none';
  needsDandruff?: boolean;
  ingredients: { key: string; role: 'help' | 'avoid' | 'info' }[];
};

/**
 * 고른 고민 하나로 본 샴푸 궁합. 숫자 점수는 쓰지 않는다(성분이 들었는지만 알고 함량은 모름).
 * - help 고민: 도움 성분 있고 강한 주의 없음 → good / 강한 주의 있음 → irritant / 도움 성분 없음 → missing
 * - avoid 고민: 강한 주의 있음 → irritant / 없음 → clear
 * - none 고민(냄새·통증·가늘어짐 등): none, 화면은 습관·약국·피부과 안내로
 * - 비듬이 있어야 하는 고민(비듬과 함께 가려움)인데 비듬이 안 보이면 avoid 고민처럼 강한 주의만 본다
 * 강한 주의(strong)는 고민의 avoid 목록이 있으면 그 안에서, avoid 고민이 아니면 보지 않는다. 약한 주의는 참고로만 돌려준다.
 */
export function concernMatch(
  product: { look: string[]; caution: string[] },
  concern: ConcernLike,
  opts: { strength: (key: string) => 'strong' | 'weak' | undefined; hasDandruff: boolean },
): { verdict: ConcernVerdict; helpful: string[]; irritants: string[]; weak: string[]; info: string[] } {
  const keys = (role: 'help' | 'avoid' | 'info') => concern.ingredients.filter((i) => i.role === role).map((i) => i.key);
  const weak = product.caution.filter((k) => opts.strength(k) === 'weak');
  const info = product.look.filter((k) => keys('info').includes(k));
  if (concern.judge === 'none') return { verdict: 'none', helpful: [], irritants: [], weak, info };

  const noDandruff = concern.needsDandruff && !opts.hasDandruff;
  const avoid = noDandruff ? product.caution.filter((k) => opts.strength(k) === 'strong') : keys('avoid');
  const irritants = product.caution.filter((k) => avoid.includes(k) && opts.strength(k) === 'strong');

  if (concern.judge === 'avoid' || noDandruff) {
    return { verdict: irritants.length ? 'irritant' : 'clear', helpful: [], irritants, weak, info };
  }
  const helpful = product.look.filter((k) => keys('help').includes(k));
  const verdict: ConcernVerdict = irritants.length ? 'irritant' : helpful.length ? 'good' : 'missing';
  return { verdict, helpful, irritants, weak, info };
}
