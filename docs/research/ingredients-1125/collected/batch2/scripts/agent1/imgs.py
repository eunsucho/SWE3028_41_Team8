# 캐시 HTML의 상세 이미지 목록(마지막 N개) 출력. 사용: py -I imgs.py CACHEKEY [N]
import sys, os, re, html, urllib.parse
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
S = r"C:\Users\eunsu\AppData\Local\Temp\claude\317ed082855200cd\469bbbed-a62e-4845-b5b5-4cf2073d4cb2\scratchpad\agent1"
k = sys.argv[1]; N = int(sys.argv[2]) if len(sys.argv) > 2 else 8
h = open(os.path.join(S, "cache", k + ".html"), encoding="utf-8").read()
i = h.find('id="prdDetail"')
if i < 0: i = h.find('prdDetail')
seg = h[i:] if i >= 0 else h
out = []
for s in re.findall(r'(?:ec-data-src|data-src|src)=["\']([^"\']+\.(?:jpe?g|png|gif|webp)[^"\']*)["\']', seg, re.I):
    s = html.unescape(s)
    if re.search(r"echosting|/icon|btn_|ico_|logo|/layout/|SkinImg|/web/product/(tiny|small|medium|extra)|footer|/_idio/|kakao|naver|banner", s, re.I): continue
    if s not in out: out.append(s)
print(k, "count", len(out))
for n, s in enumerate(out):
    if n >= len(out) - N:
        print(n, urllib.parse.unquote(s)[:230])
