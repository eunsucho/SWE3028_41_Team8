import { parseAuthUrl } from '../authUrl';

describe('parseAuthUrl', () => {
  it('# 뒤 토큰', () => {
    expect(parseAuthUrl('dupilog://auth/callback#access_token=a.b.c&refresh_token=r1&token_type=bearer')).toEqual({
      kind: 'tokens', accessToken: 'a.b.c', refreshToken: 'r1',
    });
  });
  it('Expo Go 주소 형태', () => {
    expect(parseAuthUrl('exp://192.168.0.2:8081/--/auth/callback#access_token=x&refresh_token=y').kind).toBe('tokens');
  });
  it('오류는 설명을 우선', () => {
    expect(parseAuthUrl('dupilog://auth/callback?error=access_denied&error_description=User%20cancelled')).toEqual({
      kind: 'error', message: 'User cancelled',
    });
  });
  it('아무것도 없으면 none', () => {
    expect(parseAuthUrl('dupilog://auth/callback')).toEqual({ kind: 'none' });
  });
});
