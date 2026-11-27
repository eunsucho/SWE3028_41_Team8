# 목록·메인 페이지에서 상품 링크(product_no 또는 /product/이름/번호/)와 이름 뽑기.
# 사용: py -I plist.py URL [이름정규식]
import sys, os, re, html, hashlib, urllib.parse
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
os.environ.setdefault("SCRATCH", r"C:\Users\eunsu\AppData\Local\Temp\claude\317ed082855200cd\469bbbed-a62e-4845-b5b5-4cf2073d4cb2\scratchpad\agent1")
sys.path.insert(0, r"C:\Users\eunsu\Desktop\2026\dupilog\docs\research\ingredients-1125\collected\scripts")
import fetch
u = sys.argv[1]; pat = sys.argv[2] if len(sys.argv) > 2 else ""
ok, why = fetch.robots(u); print("ROBOTS", ok, why)
if not ok: sys.exit()
key = "list_" + hashlib.md5(u.encode()).hexdigest()[:12]
cp = os.path.join(fetch.SCRATCH, "cache", key + ".html")
if os.path.exists(cp):
    h = open(cp, encoding="utf-8").read(); print("CACHE", key)
else:
    st, fu, body, cs = fetch.get(u); h = fetch.decode(body, cs); print("STATUS", st, fu, len(h))
    open(cp, "w", encoding="utf-8").write(h)
seen = {}
for m in re.finditer(r'href=["\']([^"\']*(?:product_no=\d+|/product/[^"\']+?/\d+/|/goods/goods_view\.php\?goodsNo=\d+|/products/\d+|shopdetail\.html\?branduid=\d+|product\.html\?branduid=\d+)[^"\']*)["\']', h):
    href = html.unescape(m.group(1))
    no = re.search(r'product_no=(\d+)|/product/[^/]+/(\d+)/|goodsNo=(\d+)|branduid=(\d+)|/products/(\d+)', href)
    no = next((g for g in (no.groups() if no else []) if g), href)
    seg = h[m.end(): m.end() + 1200]
    alt = re.findall(r'alt=["\']([^"\']{3,})', seg[:500])
    txt = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", seg))).strip()[:80]
    name = urllib.parse.unquote(href.split("/product/")[1].split("/")[0]) if "/product/" in href and "detail.html" not in href else ""
    cand = f"{name} | {alt[0] if alt else ''} | {txt}"
    if no not in seen or len(seen[no][1]) < len(cand):
        seen[no] = (href, cand)
for no, (href, c) in seen.items():
    if not pat or re.search(pat, c):
        print(no, c[:160], "=>", href[:120])
