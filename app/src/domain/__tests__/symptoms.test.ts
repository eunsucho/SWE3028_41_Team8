import { changeWord, deltaLabel, focusOf, score100, symptomDegrees, symptomHeadline, symptomSteps, todayHeadline, topSymptom, verdictOf } from '../symptoms';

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
    expect(todayHeadline({ redness: 1.2, oil: 0.2 }).title).toBe('붉은기\n주의');
    expect(todayHeadline({ oil: 0.1 }).title).toBe('다섯 가지 모두\n양호해요');
  });
  it('지난번 대비 단계 변화: 단계가 바뀌고 흔들림보다 클 때만', () => {
    // 붉은기 1.8(꽤) → 1.2(조금) = -1, 기름기 0.2 → 0.3 은 흔들림 안, 비듬 0.4 → 0.6 은 단계는 바뀌어도 차이 0.2라 뺀다
    expect(symptomSteps({ redness: 1.8, oil: 0.2, dandruff: 0.4 }, { redness: 1.2, oil: 0.3, dandruff: 0.6 })).toEqual({ redness: -1 });
    expect(symptomSteps({ bump: 0.2 }, { bump: 1.6 })).toEqual({ bump: 2 });
    expect(symptomSteps({}, { redness: 2 })).toEqual({});
  });

  it('가장 눈에 띄는 증상', () => {
    expect(topSymptom({ redness: 1.2, oil: 1.6 })?.key).toBe('oil');
    expect(topSymptom({ oil: 0.2 })).toBeNull();
  });
});
