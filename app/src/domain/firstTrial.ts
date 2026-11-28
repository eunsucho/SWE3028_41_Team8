// 첫 체험 흐름 v3 (Figma 16번 '첫 체험 시안 v3', ADR 0013 개정 2026-11-29):
// 첫 촬영 → 유형 공개(W1) → 그 유형의 고민 휠(W2) → 지금 쓰는 샴푸(W3) → 고민 기준 궁합(W4) → 해보기 시작.
// 결과를 먼저 보여 주고 묻는다. 화면과 무관한 규칙만 여기 둔다 (테스트: __tests__/firstTrial.test.ts).
import { degreeLevel, TYPE_NAME } from './scalpDegree';
import type { ScalpType } from './scalpType';
import { isNoticeable, SYMPTOMS, type SymptomScores } from './symptoms';

/** W1 유형 한 줄 설명 (진단처럼 들리지 않게 '~두피예요') */
export const TYPE_BLURB: Record<ScalpType, string> = {
  oily: '기름이 빨리 차는 두피예요.',
  dry: '건조해서 각질이 일어나기 쉬운 두피예요.',
  sensitive: '자극에 쉽게 붉어지는 두피예요.',
  dandruff: '비듬이 잘 생기는 두피예요.',
  seborrheic: '기름기와 붉은기가 함께 보이는 두피예요.',
  inflammatory: '뾰루지가 올라오기 쉬운 두피예요.',
  hair_loss: '머리카락 상태를 꾸준히 지켜보면 좋은 두피예요.',
  normal: '눈에 띄는 고민이 적은 두피예요.',
};

const ADVERB = ['', '조금', '꽤', '많이'] as const;

function batchim(word: string): boolean {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0;
}

/**
 * W1 본문 두 번째 문장: 사진에서 눈에 띈 증상 두 개까지, 심한 순.
 * '사진에서 기름기가 꽤 보이고, 붉은기는 조금 있어요.' / '사진에서 각질이 조금 보여요.' / '사진에서 다섯 가지 모두 괜찮아요.'
 */
export function photoSentence(deg: SymptomScores): string {
  const seen = SYMPTOMS.filter((sy) => isNoticeable(deg[sy.key])).sort((a, b) => (deg[b.key] ?? 0) - (deg[a.key] ?? 0));
  if (!seen.length) return '사진에서 다섯 가지 모두 괜찮아요.';
  const [a, b] = seen;
  const adv = (k: typeof a) => ADVERB[degreeLevel(deg[k.key] ?? 0)];
  const first = `사진에서 ${a.label}${batchim(a.label) ? '이' : '가'} ${adv(a)} 보`;
  if (!b) return `${first}여요.`;
  return `${first}이고, ${b.label}${batchim(b.label) ? '은' : '는'} ${adv(b)} 있어요.`;
}

/** W1: '지성이에요' + 설명 두 문장 */
export function typeReveal(type: ScalpType, deg: SymptomScores): { title: string; body: string } {
  return { title: itsA(TYPE_NAME[type]), body: `${TYPE_BLURB[type]} ${photoSentence(deg)}` };
}

/** 유형별로 사진 근거와 바로 이어지는 고민 (Figma W2 옆 '유형별 고민 선택지'의 ★) */
export const STAR_CONCERN: Record<ScalpType, string> = {
  oily: 'greasy',
  dry: 'tight_dry',
  sensitive: 'redness',
  dandruff: 'dandruff_fall',
  seborrheic: 'oil_flake',
  inflammatory: 'bump',
  normal: 'keep',
  hair_loss: 'thinning',
};

/**
 * W2 휠 순서: ★ 고민을 가운데에 두고 나머지를 위아래로, '딱히 없어요'는 맨 끝. start = 처음 가운데 칸.
 * (Figma의 '사진에서도 보여요' 배지는 넣지 않기로 함, 11/25)
 */
export function wheelOrder<T extends { key: string }>(list: T[], type: ScalpType): { items: T[]; start: number } {
  const nothing = list.filter((c) => c.key === 'nothing');
  const star = list.find((c) => c.key === STAR_CONCERN[type]);
  const rest = list.filter((c) => c.key !== 'nothing' && c !== star);
  if (!star) return { items: [...rest, ...nothing], start: 0 };
  const mid = Math.floor(rest.length / 2);
  return { items: [...rest.slice(0, mid), star, ...rest.slice(mid), ...nothing], start: mid };
}

/** W3 부제: 고른 고민에 맞는지 본다고 알려 준다. 성분으로 판정하지 않는 고민이면 일반 문구 */
export function shampooSubtitle(concern: { label: string; judge: string } | null | undefined): string {
  if (!concern || concern.judge === 'none') return '성분으로 내 두피와의 궁합을 봐 드려요';
  return `'${concern.label}'에 맞는지 성분으로 봐 드려요`;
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
