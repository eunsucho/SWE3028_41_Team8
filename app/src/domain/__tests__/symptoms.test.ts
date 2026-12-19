import { DISPLAY_SYMPTOMS, displayDegrees, FLAKE_VS_DANDRUFF, lookAlikeNote, SYMPTOMS, changeWord, deltaLabel, focusOf, scoreGap, symptomDegrees, symptomHeadline, symptomChanges, symptomScore, todayHeadline, topSymptom, verdictOf } from '../symptoms';

const item = (expected: number) => ({ grade: Math.round(expected), expected, probs: [0.25, 0.25, 0.25, 0.25] });

describe('symptoms', () => {
  it('두피 타입 정도를 증상 5가지로 옮긴다', () => {
    const result = {
      items: {
        micro_keratin: item(0.6),
        excess_sebum: item(1.2),
        inter_follicular_erythema: item(1.8),
        follicular_pustule: item(0.1),
        dandruff: item(0.3),
        hair_loss: item(0),
      },
    } as never;
    expect(symptomDegrees(result)).toEqual({ oil: 1.2, redness: 1.8, flake: 0.6, dandruff: 0.3, bump: 0.1 });
  });

  it('판정 말과 점수', () => {
    expect(verdictOf(0.2)).toBe('양호');
    expect(verdictOf(1.2)).toBe('주의');
    expect(verdictOf(1.8)).toBe('관리 필요');
    expect(verdictOf(2.6)).toBe('집중 관리');
    expect(symptomScore(1.5)).toBe(70);
    expect(scoreGap(0.3)).toBe(6);
  });

  it('흔들림 기준 안쪽은 그대로', () => {
    expect(changeWord(1.5, 1.3).word).toBe('그대로');
    expect(changeWord(1.5, 1.0)).toEqual({ word: '조금 줄었어요', tone: 'better' });
    expect(changeWord(1.0, 2.5).tone).toBe('worse');
    expect(deltaLabel(1.5, 1.4)).toBeNull();
    expect(deltaLabel(1.86, 1.53)).toBe('+6'); // 63점 → 69점: 좋아지면 +
  });

  it('타입별 주목 항목', () => {
    expect(focusOf('seborrheic')).toEqual(['redness', 'oil']);
    expect(focusOf(null)).toEqual(['oil', 'redness']);
  });

  it('해보기 결과 한 줄', () => {
    expect(symptomHeadline({ dry: 1.5, sensitive: 1.8 }, { dry: 0.2, sensitive: 1.9 })).toBe('시작할 때보다 각질이 줄었어요');
    expect(symptomHeadline({ oily: 1.5, inflammatory: 0.2 }, { oily: 0.5, inflammatory: 1.2 })).toBe('기름기가 줄고, 뾰루지가 늘었어요');
    expect(symptomHeadline({ oily: 1 }, { oily: 1.1 })).toBe('시작할 때와 비교해 큰 변화가 없어요');
  });

  it('지난번과 비교 문장', () => {
    expect(symptomHeadline({ oily: 1 }, { oily: 1.1 }, 0.3, '지난번')).toBe('지난번과 비교해 큰 변화가 없어요');
    expect(symptomHeadline({ sensitive: 2 }, { sensitive: 1 }, 0.3, '지난번')).toBe('지난번보다 붉은기가 줄었어요');
  });

  it('오늘 상태 한 줄', () => {
    expect(todayHeadline({ redness: 1.2, oil: 0.2 }).title).toBe('붉은기\n주의');
    expect(todayHeadline({ oil: 0.1 }).title).toBe('다섯 가지 모두\n양호해요');
  });
  it('지난번 대비 단계 변화: 단계가 바뀌고 흔들림보다 클 때만', () => {
    // 붉은기 1.8(꽤) → 1.2(조금) = -1, 기름기 0.2 → 0.3 은 흔들림 안, 비듬 0.4 → 0.6 은 단계는 바뀌어도 차이 0.2라 뺀다
    // 흔들림 기준(0.3 ≈ 6점)을 넘게 줄면 개선, 늘면 악화, 안쪽이면 아무것도 없음
    expect(symptomChanges({ redness: 1.8, oil: 0.2, dandruff: 0.4 }, { redness: 1.2, oil: 0.3, dandruff: 0.6 })).toEqual({ redness: 'improved' });
    expect(symptomChanges({ bump: 0.2 }, { bump: 1.6 })).toEqual({ bump: 'worsened' });
    expect(symptomChanges({ oil: 1.0 }, { oil: 1.3 })).toEqual({}); // 정확히 0.3 → 그대로
    expect(symptomChanges({ oil: 1.0 }, { oil: 1.31 })).toEqual({ oil: 'worsened' });
    expect(symptomChanges({}, { redness: 2 })).toEqual({});
  });

  it('가장 눈에 띄는 증상', () => {
    expect(topSymptom({ redness: 1.2, oil: 1.6 })?.key).toBe('oil');
    expect(topSymptom({ oil: 0.2 })).toBeNull();
  });
});

describe('화면 6가지 (증상 5가지 + 탈모)', () => {
  const result = { items: {
    micro_keratin: { expected: 0.6 }, excess_sebum: { expected: 1.7 }, inter_follicular_erythema: { expected: 0.6 },
    follicular_pustule: { expected: 0.15 }, dandruff: { expected: 0.1 }, hair_loss: { expected: 2.2 },
  } } as never;

  it('목록은 6개, 증상 계산용 SYMPTOMS는 5개 그대로 (탈모는 참고 지표)', () => {
    expect(DISPLAY_SYMPTOMS.map((s) => s.key)).toEqual(['oil', 'redness', 'flake', 'dandruff', 'bump', 'hair']);
    expect(SYMPTOMS).toHaveLength(5);
  });

  it('displayDegrees는 탈모 정도를 hair로 더한다', () => {
    const d = displayDegrees(result);
    expect(d.hair).toBe(2.2);
    expect(d.oil).toBe(1.7);
    expect(symptomDegrees(result)).not.toHaveProperty('hair');
  });

  it('탈모도 흔들림 기준을 넘으면 개선·악화', () => {
    expect(symptomChanges({ hair: 1.0 }, { hair: 1.5 })).toEqual({ hair: 'worsened' });
    expect(symptomChanges({ hair: 1.0 }, { hair: 1.2 })).toEqual({});
  });
});

describe('lookAlikeNote (각질·비듬 구분 한 줄)', () => {
  it('각질이나 비듬이 양호가 아니면 구분 한 줄을 준다', () => {
    expect(lookAlikeNote({ flake: 0.6, dandruff: 0.1 })).toBe(FLAKE_VS_DANDRUFF);
    expect(lookAlikeNote({ flake: 0.1, dandruff: 1.2 })).toBe(FLAKE_VS_DANDRUFF);
  });
  it('둘 다 양호하거나 값이 없으면 null', () => {
    expect(lookAlikeNote({ flake: 0.2, dandruff: 0.4, oil: 2 })).toBeNull();
    expect(lookAlikeNote({})).toBeNull();
  });
});
