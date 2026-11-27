# sitemap.xml에서 URL 찾기 (robots 확인 후). 사용: py -I sm.py https://dom/sitemap.xml [kw1,kw2] [--max 8] [--subkw prod]
import sys, os, re, urllib.parse, gzip
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import f5

start = sys.argv[1]
kws = sys.argv[2].split(",") if len(sys.argv) > 2 and not sys.argv[2].startswith("--") else []
mx = int(sys.argv[sys.argv.index("--max") + 1]) if "--max" in sys.argv else 8
subkw = sys.argv[sys.argv.index("--subkw") + 1] if "--subkw" in sys.argv else r"prod|goods|item|product"
seen, queue, urls = set(), [start], []
while queue and len(seen) < mx:
    u = queue.pop(0)
    if u in seen:
        continue
    seen.add(u)
    ok, why = f5.robots(u)
    if not ok:
        print("BLOCKED", u, why)
        continue
    st, fu, body, cs = f5.get(u)
    if body[:2] == b"\x1f\x8b":
        body = gzip.decompress(body)
    x = f5.decode(body, cs)
    locs = [urllib.parse.unquote(l.strip()) for l in re.findall(r"<loc>\s*(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?\s*</loc>", x, re.S)]
    print(f"# {u} -> {st}, {len(locs)} locs")
    if "<sitemapindex" in x:
        locs = [l for l in locs if re.search(subkw, l, re.I)] or locs
        print("  sub:", locs[:20])
        queue.extend(locs)
    else:
        urls.extend(locs)
for l in urls:
    if not kws or any(k.lower() in l.lower() for k in kws):
        print(l)
print("TOTAL", len(urls))
