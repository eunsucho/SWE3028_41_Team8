import { resolveServerUrl } from '../serverUrl';

describe('resolveServerUrl', () => {
  it('PC 브라우저(localhost)에서는 내부 IP를 localhost로', () => {
    expect(resolveServerUrl('http://10.221.82.243:8001', 'localhost')).toBe('http://localhost:8001');
    expect(resolveServerUrl('http://192.168.0.5:8001', '127.0.0.1')).toBe('http://localhost:8001');
  });
  it('휴대폰(페이지 주소 없음)이나 배포 웹에서는 그대로', () => {
    expect(resolveServerUrl('http://10.221.82.243:8001', null)).toBe('http://10.221.82.243:8001');
    expect(resolveServerUrl('http://10.221.82.243:8001', 'dupilog.expo.app')).toBe('http://10.221.82.243:8001');
  });
  it('공개 주소는 건드리지 않는다', () => {
    expect(resolveServerUrl('https://api.dupilog.app', 'localhost')).toBe('https://api.dupilog.app');
  });
});
