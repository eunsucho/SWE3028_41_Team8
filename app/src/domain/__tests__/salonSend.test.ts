import {
  daysAgo, formatPhone, isValidPhone, matchesClient, nextVisitOn, normalizePhone, sendErrorText, shareMessage, shareUrl, symptomRows, weeksChipLabel,
} from '../salonSend';

describe('salonSend', () => {
  it('전화번호: 숫자만 남기고 휴대폰 번호만 통과', () => {
    expect(normalizePhone('010-1234-5678')).toBe('01012345678');
    expect(normalizePhone('010 1234 56789 0')).toBe('01012345678');
    expect(isValidPhone('01012345678')).toBe(true);
    expect(isValidPhone('0161234567')).toBe(true);
    expect(isValidPhone('0212345678')).toBe(false);
    expect(isValidPhone('0101234')).toBe(false);
  });

  it('입력 중 번호 모양', () => {
    expect(formatPhone('010')).toBe('010');
    expect(formatPhone('01012')).toBe('010-12');
    expect(formatPhone('01012345678')).toBe('010-1234-5678');
    expect(formatPhone('0161234567')).toBe('016-123-4567');
  });

  it('손님 찾기: 숫자면 번호, 글자면 이름', () => {
    const c = { phone: '01012345678', name: '김 민지' };
    expect(matchesClient(c, '5678')).toBe(true);
    expect(matchesClient(c, '010-1234')).toBe(true);
    expect(matchesClient(c, '민지')).toBe(true);
    expect(matchesClient(c, '9999')).toBe(false);
    expect(matchesClient({ phone: '01012345678', name: null }, '민지')).toBe(false);
    expect(matchesClient(c, '  ')).toBe(true);
  });

  it('다음 방문일: n주 뒤, 고른 칩만 날짜', () => {
    const today = new Date(2026, 10, 28); // 11/28
    expect(nextVisitOn(today, 3)).toBe('2026-12-19');
    expect(nextVisitOn(today, 6)).toBe('2027-01-09');
    expect(weeksChipLabel(today, 3, true)).toBe('3주 · 12/19');
    expect(weeksChipLabel(today, 2, false)).toBe('2주');
  });

  it('보낼 글과 링크', () => {
    const url = shareUrl('https://dupilog.expo.app/', 'AbCdEfGhIjKlMnOpQrStUv');
    expect(url).toBe('https://dupilog.expo.app/r/AbCdEfGhIjKlMnOpQrStUv');
    expect(shareMessage({ salon: 'OO헤어', designer: '지수', clientName: '김민지', hasNote: true, url }))
      .toBe(`[OO헤어] 김민지 님, 오늘 두피 기록이 도착했어요. 지수 디자이너 한마디도 있어요.\n${url}`);
    expect(shareMessage({ salon: 'OO헤어', designer: null, clientName: ' ', hasNote: false, url }))
      .toBe(`[OO헤어] 오늘 두피 기록이 도착했어요.\n${url}`);
  });

  it('보내기 실패 메시지', () => {
    expect(sendErrorText('phone_invalid')).toBe('휴대폰 번호를 확인해 주세요.');
    expect(sendErrorText('ERROR: salon_name_required')).toContain('매장 이름');
    expect(sendErrorText('fetch failed')).toContain('인터넷 연결');
  });

  it('지난 방문 n일 전', () => {
    const today = new Date(2026, 10, 28, 9);
    expect(daysAgo(new Date(2026, 10, 2, 22).toISOString(), today)).toBe('26일 전');
    expect(daysAgo(new Date(2026, 10, 27, 23).toISOString(), today)).toBe('어제');
    expect(daysAgo(new Date(2026, 10, 28, 1).toISOString(), today)).toBe('오늘');
  });

  it('증상 줄: 눈에 띈 것부터 세 줄, 바뀐 것만 처음 단계', () => {
    const first = { oil: 1.0, redness: 2.1, flake: 0.1, dandruff: 0.1, bump: 0.1 };
    const today = { oil: 1.1, redness: 1.1, flake: 0.2, dandruff: 0.1, bump: 0.1 };
    const rows = symptomRows(first, today);
    expect(rows.map((r) => r.label)).toEqual(['붉은기', '기름기', '각질']);
    expect(rows[0]).toMatchObject({ from: '꽤', verdict: '조금 있어요', tone: 'better' });
    expect(rows[1]).toMatchObject({ from: null, verdict: '조금 있어요', tone: 'same' });
    expect(rows[2].verdict).toBe('괜찮아요');
  });

  it('흔들림 안쪽이면 단계가 달라도 처음 단계를 붙이지 않는다', () => {
    expect(symptomRows({ redness: 1.6 }, { redness: 1.4 })[0]).toMatchObject({ from: null, tone: 'same' });
  });

  it('처음 기록이 없으면 오늘만', () => {
    const rows = symptomRows(null, { oil: 2.0, redness: 0.2, flake: 0.1, dandruff: 0, bump: 0 });
    expect(rows[0]).toMatchObject({ label: '기름기', verdict: '꽤 있어요', from: null });
    expect(rows).toHaveLength(3);
  });
});
