import { pickLargestPictureSize } from '../camera';

describe('pickLargestPictureSize', () => {
  it('iOS: Photo 프리셋 우선', () => {
    expect(pickLargestPictureSize(['Low', 'Medium', 'High', 'Photo', '1920x1080'])).toBe('Photo');
  });
  it('안드로이드: 넓이가 가장 큰 것', () => {
    expect(pickLargestPictureSize(['1920x1080', '4032x3024', '3264x2448'])).toBe('4032x3024');
  });
  it('알 수 없으면 undefined (기본값 사용)', () => {
    expect(pickLargestPictureSize(['Low', 'High'])).toBeUndefined();
    expect(pickLargestPictureSize([])).toBeUndefined();
  });
});
