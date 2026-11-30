import { habitsToTags, HABITS, NO_HABIT, toggleHabit } from '../habits';

describe('평소 습관 질문', () => {
  it('고를 수 있는 것: 음주·수면 부족·스트레스·운동·염색·펌·해당 없음', () => {
    expect([...HABITS]).toEqual(['음주', '수면 부족', '스트레스', '운동', '염색', '펌', '해당 없음']);
  });
  it('여러 개를 고를 수 있고, 다시 누르면 뺀다', () => {
    let s = toggleHabit([], '음주');
    s = toggleHabit(s, '운동');
    expect(s).toEqual(['음주', '운동']);
    expect(toggleHabit(s, '음주')).toEqual(['운동']);
  });
  it('해당 없음을 고르면 나머지가 빠지고, 다른 걸 고르면 해당 없음이 빠진다', () => {
    expect(toggleHabit(['음주', '운동'], NO_HABIT)).toEqual([NO_HABIT]);
    expect(toggleHabit([NO_HABIT], '염색')).toEqual(['염색']);
  });
  it('저장 태그에는 해당 없음을 넣지 않는다', () => {
    expect(habitsToTags([NO_HABIT])).toEqual([]);
    expect(habitsToTags(['음주', '펌'])).toEqual(['음주', '펌']);
  });
});
