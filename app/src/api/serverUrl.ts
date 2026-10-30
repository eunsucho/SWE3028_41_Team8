/**
 * 휴대폰은 PC의 내부 IP(예: 10.x.x.x)로 서버에 붙어야 하지만,
 * PC 브라우저에서 localhost로 연 웹 앱은 내부 IP 요청이 막힐 수 있다 → 같은 PC면 localhost로 바꾼다.
 */
export function resolveServerUrl(configured: string, pageHost: string | null): string {
  if (pageHost !== 'localhost' && pageHost !== '127.0.0.1') return configured;
  try {
    const u = new URL(configured);
    if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(u.hostname)) {
      u.hostname = 'localhost';
      return u.toString().replace(/\/$/, '');
    }
  } catch {
    // 잘못된 주소면 그대로 둔다
  }
  return configured;
}
