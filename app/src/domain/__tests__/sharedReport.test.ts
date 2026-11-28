import type { SharedReport, SharedVisit } from '@/data/sharedReport';
import { fetchSharedReport } from '@/data/sharedReport';

import { nextVisitLabel, senderLine, summarizeShared } from '../sharedReport';

// 정도(0~3) → 6항목 기대 등급값이 그 값인 결과. 붉은기 = inter_follicular_erythema
function visit(id: string, day: string, redness: number, scalp: SharedVisit['result']['scalp_type'] = 'sensitive'): SharedVisit {
  const item = (v: number) => ({ grade: Math.round(v), expected: v, probs: [0.25, 0.25, 0.25, 0.25] });
  return {
    id, created_at: `${day}T10:00:00Z`, washed_hours_ago: 24, image_url: null,
    result: {
      scalp_type: scalp,
      items: {
        micro_keratin: item(0.2), excess_sebum: item(0.2), inter_follicular_erythema: item(redness),
        follicular_pustule: item(0), dandruff: item(0), hair_loss: item(0),
      },
    } as unknown as SharedVisit['result'],
  };
}

const base: Omit<SharedReport, 'visits'> = {
  salon_name: 'OO헤어', designer_name: '지수', designer_note: null, next_visit_on: '2026-12-19', booking_url: null, expires_at: '2027-02-26T00:00:00Z',
};

describe('summarizeShared', () => {
  it('비교 기준은 처음 방문, 이번 방문은 가장 최근 (순서가 섞여 와도)', () => {
    const sm = summarizeShared({ ...base, visits: [visit('c', '2026-11-28', 1.0), visit('a', '2026-09-07', 2.0), visit('b', '2026-10-05', 1.9)] });
    expect(sm.first?.id).toBe('a');
    expect(sm.current.id).toBe('c');
    expect(sm.title).toBe('처음보다 붉은기가 줄었어요');
    expect(sm.history.map((h) => h.id)).toEqual(['a', 'b', 'c']);
  });

  it('흔들림 기준보다 작은 변화는 말하지 않는다', () => {
    const sm = summarizeShared({ ...base, visits: [visit('a', '2026-09-07', 1.2), visit('b', '2026-11-28', 1.0)] });
    expect(sm.title).toBe('처음과 비교해 큰 변화가 없어요');
  });

  it('방문이 한 번이면 비교 없이 오늘 상태', () => {
    const sm = summarizeShared({ ...base, visits: [visit('a', '2026-11-28', 1.0)] });
    expect(sm.first).toBeNull();
    expect(sm.firstDeg).toBeNull();
    expect(sm.title).toBe('붉은기가 조금 있어요');
  });

  it('민감성은 붉은기를 먼저 보고, 방문별 단계를 낸다', () => {
    const sm = summarizeShared({ ...base, visits: [visit('a', '2026-09-07', 2.0), visit('b', '2026-11-28', 1.0)] });
    expect(sm.focus).toBe('redness');
    expect(sm.history.map((h) => h.level)).toEqual([2, 1]);
  });
});

describe('표시 문구', () => {
  it('다음 방문일', () => {
    expect(nextVisitLabel('2026-12-19')).toBe('12/19 (토)');
    expect(nextVisitLabel('12-19')).toBeNull();
  });
  it('보낸 곳', () => {
    expect(senderLine(base)).toBe('OO헤어 · 지수 디자이너가 보냈어요');
    expect(senderLine({ ...base, designer_name: null })).toBe('OO헤어에서 보냈어요');
  });
});

describe('fetchSharedReport', () => {
  const ok = (body: unknown, status = 200) => jest.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });

  it('모양이 틀린 토큰은 부르지도 않는다', async () => {
    const f = ok({});
    expect(await fetchSharedReport('../etc', f as unknown as typeof fetch)).toEqual({ ok: false, reason: 'not_found' });
    expect(f).not.toHaveBeenCalled();
  });
  it('404는 열 수 없는 링크, 500은 오류', async () => {
    expect(await fetchSharedReport('A'.repeat(22), ok({}, 404) as unknown as typeof fetch)).toEqual({ ok: false, reason: 'not_found' });
    expect(await fetchSharedReport('A'.repeat(22), ok({}, 500) as unknown as typeof fetch)).toEqual({ ok: false, reason: 'error' });
  });
  it('정상 응답', async () => {
    const r = await fetchSharedReport('A'.repeat(22), ok({ ...base, visits: [visit('a', '2026-11-28', 1)] }) as unknown as typeof fetch);
    expect(r.ok).toBe(true);
  });
});
