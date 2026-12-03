/** 홈 말풍선 대사. 두피 상태·날짜와 상관없이 언제 나와도 맞는 말만 넣는다 (한 줄, 18자 안쪽) */
export const CHAT = [
  '오늘도 반가워요',
  '오늘 하루는 어땠어요?',
  '저를 누르면 통통 튀어요',
  '오늘은 일찍 자요',
  '물은 미지근한 게 좋아요',
  '샴푸는 깨끗이 헹궈 주세요',
  '손톱 말고 손끝으로 감아요',
  '자기 전에 머리는 꼭 말려요',
  '젖은 머리는 살살 빗어 주세요',
  '두피도 햇볕에 타요',
  '드라이기는 조금 멀리서 써요',
  '오늘 날씨는 어때요?',
];

/** 아무거나 하나. 방금 한 말은 빼고 고른다 */
export function randomChat(last?: string, rand: () => number = Math.random): string {
  const pool = CHAT.filter((c) => c !== last);
  return pool[Math.floor(rand() * pool.length)];
}
