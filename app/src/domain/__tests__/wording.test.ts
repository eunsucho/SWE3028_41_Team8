import { keepWords } from '../wording';

test('단어 안에만 이음 글자를 넣고 보이는 글자는 그대로 둔다', () => {
  const s = '두피 사진 100장 중, 좋아요!\n다음 줄';
  const out = keepWords(s);
  expect(out.replace(/‍/g, '')).toBe(s);
  expect(out).toContain('좋‍아‍요‍!');
  expect(out).not.toMatch(/‍[\s]/);
  expect(out).not.toMatch(/[\s]‍/);
});
