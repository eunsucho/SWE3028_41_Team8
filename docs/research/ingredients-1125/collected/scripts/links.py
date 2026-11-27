# 페이지 1건에서 링크(+앵커 텍스트) 뽑기. 사용: py links.py URL [href패턴] [텍스트패턴]
import sys, os, re, html
sys.path.insert(0, os.path.dirname(__file__))
import fetch
u = sys.argv[1]; pat = sys.argv[2] if len(sys.argv) > 2 else r"mall|shop|store|product|goods"
tp = sys.argv[3] if len(sys.argv) > 3 else ""
ok, why = fetch.robots(u)
print("ROBOTS", ok, why)
if ok:
    st, fu, body, cs = fetch.get(u)
    h = fetch.decode(body, cs)
    print("STATUS", st, fu, len(h))
    import hashlib
    open(os.path.join(fetch.SCRATCH, "cache", "links_" + hashlib.md5(u.encode()).hexdigest()[:12] + ".html"), "w", encoding="utf-8").write(h)
    seen = set()
    for m in re.finditer(r'<a\b[^>]*href=["\']([^"\'#]+)["\'][^>]*>(.*?)</a>', h, re.S | re.I):
        x, t = m.group(1), re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", m.group(2)))).strip()
        alt = re.findall(r'alt=["\']([^"\']+)', m.group(2))
        t = (t + " " + " ".join(alt)).strip()
        if re.search(pat, x, re.I) and (not tp or re.search(tp, t)) and (x, t) not in seen:
            seen.add((x, t)); print(t[:80], "=>", x[:200])
