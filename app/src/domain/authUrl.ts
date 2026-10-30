/** OAuth 리다이렉트 주소(…#access_token=…&refresh_token=… 또는 ?error=…)에서 값 꺼내기 */
export type AuthUrlParams =
  | { kind: 'tokens'; accessToken: string; refreshToken: string }
  | { kind: 'error'; message: string }
  | { kind: 'none' };

export function parseAuthUrl(url: string): AuthUrlParams {
  const params = new URLSearchParams();
  const hashIndex = url.indexOf('#');
  const queryIndex = url.indexOf('?');
  if (queryIndex >= 0) new URLSearchParams(url.slice(queryIndex + 1, hashIndex > queryIndex ? hashIndex : undefined)).forEach((v, k) => params.set(k, v));
  if (hashIndex >= 0) new URLSearchParams(url.slice(hashIndex + 1)).forEach((v, k) => params.set(k, v));

  const error = params.get('error_description') ?? params.get('error');
  if (error) return { kind: 'error', message: error };
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (accessToken && refreshToken) return { kind: 'tokens', accessToken, refreshToken };
  return { kind: 'none' };
}
