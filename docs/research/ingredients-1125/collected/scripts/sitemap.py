# sitemap.xml에서 제품 URL 찾기 (robots 확인 후). 사용: py sitemap.py https://dom/sitemap.xml [kw1,kw2] [--max 6]
import sys, os, re, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
import fetch

start = sys.argv[1]
kws = sys.argv[2].split(",") if len(sys.argv) > 2 and not sys.argv[2].startswith("--") else []
mx = int(sys.argv[sys.argv.index("--max") + 1]) if "--max" in sys.argv else 6
seen, queue, urls = set(), [start], []
while queue and len(seen) < mx:
    u = queue.pop(0)
    if u in seen:
        continue
    seen.add(u)
    ok, why = fetch.robots(u)
    if not ok:
        print("BLOCKED", u, why)
        continue
    st, fu, body, cs = fetch.get(u)
    x = fetch.decode(body, cs)
    locs = [urllib.parse.unquote(l.strip()) for l in re.findall(r"<loc>(.*?)</loc>", x, re.S)]
    print(f"# {u} -> {st}, {len(locs)} locs")
    if "<sitemapindex" in x:
        # 제품 sitemap 우선
        locs.sort(key=lambda l: 0 if re.search(r"prod|goods|item", l, re.I) else 1)
        queue.extend(locs)
    else:
        urls.extend(locs)
for l in urls:
    if not kws or any(k.lower() in l.lower() for k in kws):
        print(l)
print("TOTAL", len(urls))
