import { changeWord, deltaLabel, focusOf, score100, symptomDegrees, symptomHeadline, todayHeadline, verdictOf } from '../symptoms';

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
    expect(verdictOf(0.2)).toBe('괜찮아요');
    expect(verdictOf(1.2)).toBe('조금 있어요');
    expect(verdictOf(2.6)).toBe('많아요');
    expect(score100(1.5)).toBe(50);
  });

  it('흔들림 기준 안쪽은 그대로', () => {
    expect(changeWord(1.5, 1.3).word).toBe('그대로');
    expect(changeWord(1.5, 1.0)).toEqual({ word: '조금 줄었어요', tone: 'better' });
    expect(changeWord(1.0, 2.5).tone).toBe('worse');
    expect(deltaLabel(1.5, 1.4)).toBeNull();
    expect(deltaLabel(1.86, 1.53)).toBe('−11');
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
    expect(todayHeadline({ redness: 1.2, oil: 0.2 }).title).toBe('붉은기가\n조금 있어요');
    expect(todayHeadline({ oil: 0.1 }).title).toBe('다섯 가지 모두\n괜찮아요');
  });
});
