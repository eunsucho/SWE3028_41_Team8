// 미용실 모드 S1·S2 화면 규칙 (ADR 0014, 인계 docs/handoff-salon.md, Figma 18번 S1·S2).
// 화면과 무관한 계산만 둔다 (테스트: __tests__/salonSend.test.ts).
import { judgeChange } from './judge';
import { degreeLevel, RECORD_THRESHOLD } from './scalpDegree';
import { LEVEL_SHORT } from './sharedReport';
import { isNoticeable, SYMPTOMS, verdictOf, type SymptomKey, type SymptomScores } from './symptoms';

/** 입력한 번호 → 숫자만 (11자리까지) */
export function normalizePhone(input: string): string {
  return input.replace(/\D/g, '').slice(0, 11);
}

/** 휴대폰 번호(010·011·016~019, 10~11자리)만. DB 함수 send_salon_report와 같은 규칙 */
export function isValidPhone(digits: string): boolean {
  return /^01[016789][0-9]{7,8}$/.test(digits);
}

/** '01012345678' → '010-1234-5678' (입력 중에도 길이에 맞춰) */
export function formatPhone(digits: string): string {
  const d = normalizePhone(digits);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  const mid = d.length === 11 ? 7 : 6;
  return `${d.slice(0, 3)}-${d.slice(3, mid)}-${d.slice(mid)}`;
}

/** S1 검색: 숫자를 쳤으면 번호에, 글자를 쳤으면 이름에서 찾는다 */
export function matchesClient(c: { phone: string; name: string | null }, query: string): boolean {
  const q = query.trim();
  if (!q) return true;
  const digits = normalizePhone(q);
  if (digits && /^[\d\s-]+$/.test(q)) return c.phone.includes(digits);
  return (c.name ?? '').replace(/\s/g, '').includes(q.replace(/\s/g, ''));
}

/** 오늘부터 n주 뒤 (YYYY-MM-DD, 폰 시간대) */
export function nextVisitOn(today: Date, weeks: number): string {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + weeks * 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 다음 방문 칩: 고른 것만 날짜까지 ('3주 · 12/19') */
export function weeksChipLabel(today: Date, weeks: number, selected: boolean): string {
  if (!selected) return `${weeks}주`;
  const [, m, d] = nextVisitOn(today, weeks).split('-');
  return `${weeks}주 · ${m}/${d}`;
}

export const VISIT_WEEKS = [2, 3, 4] as const;

/** 리포트 링크 */
export function shareUrl(base: string, token: string): string {
  return `${base.replace(/\/+$/, '')}/r/${token}`;
}

/** 카톡·문자에 붙여 보낼 글 (Figma 18번 '문자'). 디자이너 한 줄이 있을 때만 '한마디도 있어요' */
export function shareMessage({ salon, designer, clientName, hasNote, url }:
  { salon: string; designer: string | null; clientName: string | null; hasNote: boolean; url: string }): string {
  const who = clientName?.trim() ? `${clientName.trim()} 님, ` : '';
  const extra = hasNote ? ` ${designer?.trim() ? `${designer.trim()} 디자이너` : '디자이너'} 한마디도 있어요.` : '';
  return `[${salon}] ${who}오늘 두피 기록이 도착했어요.${extra}\n${url}`;
}

/** 보내기 실패 메시지(DB 함수 예외 이름) → 화면 문구 */
export function sendErrorText(message: string): string {
  if (message.includes('phone_invalid')) return '휴대폰 번호를 확인해 주세요.';
  if (message.includes('salon_name_required')) return '마이 › 미용실 모드에서 매장 이름을 먼저 적어 주세요.';
  if (message.includes('observation_not_found')) return '분석이 끝난 내 기록만 보낼 수 있어요.';
  if (message.includes('note_too_long')) return '디자이너 한 줄은 300자까지 쓸 수 있어요.';
  if (message.includes('login_required')) return '다시 로그인해 주세요.';
  return '보내지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.';
}

/** 'n일 전' (S1 지난 방문) */
export function daysAgo(iso: string, today: Date): string {
  const a = new Date(iso);
  const days = Math.round((Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86_400_000);
  return days <= 0 ? '오늘' : days === 1 ? '어제' : `${days}일 전`;
}

export type SymptomRow = { key: SymptomKey; label: string; color: string; verdict: string; from: string | null; tone: 'better' | 'worse' | 'same' };

/**
 * S2 결과 카드 증상 줄 (시안: 붉은기 '꽤 →' 조금 있어요 / 기름기 조금 있어요 / 각질 괜찮아요).
 * 처음이나 오늘 눈에 띈 증상을 심한 순으로, 모자라면 나머지로 채워 max줄.
 * 처음 단계('꽤 →')는 흔들림 기준을 넘게 바뀌고 단계도 달라졌을 때만 붙인다.
 */
export function symptomRows(first: SymptomScores | null, today: SymptomScores, max = 3): SymptomRow[] {
  const peak = (k: SymptomKey) => Math.max(today[k] ?? 0, first?.[k] ?? 0);
  const shown = SYMPTOMS.filter((sy) => today[sy.key] != null);
  const notable = shown.filter((sy) => isNoticeable(peak(sy.key))).sort((a, b) => peak(b.key) - peak(a.key));
  const rest = shown.filter((sy) => !notable.includes(sy));
  return [...notable, ...rest].slice(0, max).map((sy) => {
    const b = today[sy.key]!;
    const a = first?.[sy.key];
    let from: string | null = null;
    let tone: SymptomRow['tone'] = 'same';
    if (a != null && degreeLevel(a) !== degreeLevel(b)) {
      const ch = judgeChange(a, b, RECORD_THRESHOLD);
      if (ch !== 'same') {
        from = LEVEL_SHORT[degreeLevel(a)];
        tone = ch === 'improved' ? 'better' : 'worse';
      }
    }
    return { key: sy.key, label: sy.label, color: sy.color, verdict: verdictOf(b), from, tone };
  });
}
