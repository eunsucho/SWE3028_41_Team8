// 촬영 뒤 "평소 습관" 질문 (capture/tags). 고른 것은 기록의 tags로 저장되고, 태그 인사이트(insights.ts)가
// "음주 표시한 날은 지성 정도가 평소보다 높았어요"처럼 같이 나타나는 경향을 보여 준다. 원인이 아니라 같이 나온 것이다.
export const HABITS = ['음주', '수면 부족', '스트레스', '운동', '염색', '펌', '해당 없음'] as const;
export const NO_HABIT = '해당 없음';

/** 칩을 눌렀을 때: 이미 골랐으면 빼고, 아니면 더한다. '해당 없음'은 다른 것과 같이 못 고른다 */
export function toggleHabit(selected: readonly string[], habit: string): string[] {
  if (selected.includes(habit)) return selected.filter((h) => h !== habit);
  if (habit === NO_HABIT) return [NO_HABIT];
  return [...selected.filter((h) => h !== NO_HABIT), habit];
}

/** 저장할 태그: '해당 없음'은 태그로 남기지 않는다 (경향 계산에 끼지 않게) */
export function habitsToTags(selected: readonly string[]): string[] {
  return selected.filter((h) => h !== NO_HABIT);
}
