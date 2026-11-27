# cafe24 목록/검색 페이지에서 (product_no, 상품명) 뽑기. 사용: py c24list.py URL [이름패턴]
import sys, os, re, html, hashlib
sys.path.insert(0, os.path.dirname(__file__))
import fetch
u = sys.argv[1]; pat = sys.argv[2] if len(sys.argv) > 2 else ""
ok, why = fetch.robots(u); print("ROBOTS", ok, why)
if not ok: sys.exit()
st, fu, body, cs = fetch.get(u); h = fetch.decode(body, cs); print("STATUS", st, len(h))
names = {}
for m in re.finditer(r'product_no=(\d+)', h):
    n = m.group(1)
    seg = h[m.end(): m.end() + 1500]
    alts = re.findall(r'alt="([^"]{4,})"', seg[:600])
    txt = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", seg))).strip()
    cand = (alts[0] if alts else "") + " | " + txt[:90]
    if n not in names or len(names[n]) < len(cand):
        names[n] = cand
for n, c in names.items():
    if not pat or re.search(pat, c):
        print(n, c)
