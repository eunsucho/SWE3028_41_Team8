# agent2 수집 도구. 모든 요청은 fetch.robots() 통과 후 fetch.get() (3.5초 간격)으로만 한다.
# 사용:
#   py -I tool.py probe dom1 dom2 ...          robots + 첫 화면 제목
#   py -I tool.py robots URL                    robots 판정만
#   py -I tool.py sitemap URL [kw,kw] [--max N] sitemap에서 URL 찾기
#   py -I tool.py links URL [hrefpat] [textpat] 링크 뽑기
#   py -I tool.py c24 URL [namepat]             cafe24 목록에서 product_no/이름
#   py -I tool.py page URL                      상세 1건: 캐시 저장, 고시표 전성분 후보·용량·기능성·이미지 목록
#   py -I tool.py img URL OUT                   이미지 1장 받기 (robots 확인)
import sys, os, re, html, json, hashlib, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import fetch

S = fetch.SCRATCH


def cache_put(url, h, pre=""):
    key = pre + hashlib.md5(url.encode()).hexdigest()[:12]
    open(os.path.join(S, "cache", key + ".html"), "w", encoding="utf-8").write(h)
    return key


def cache_get(url, pre=""):
    key = pre + hashlib.md5(url.encode()).hexdigest()[:12]
    p = os.path.join(S, "cache", key + ".html")
    return open(p, encoding="utf-8").read() if os.path.exists(p) else None


def fetch_ok(u, use_cache=True):
    if use_cache:
        h = cache_get(u)
        if h is not None:
            return 200, u, h
    ok, why = fetch.robots(u)
    if not ok:
        print("BLOCKED", u, why)
        return None, u, None
    st, fu, body, cs = fetch.get(u)
    h = fetch.decode(body, cs)
    if st == 200:
        cache_put(u, h)
    return st, fu, h


def probe(doms):
    for d in doms:
        url = d if d.startswith("http") else f"https://{d}/"
        ok, why = fetch.robots(url)
        if not ok:
            print(json.dumps([d, False, why], ensure_ascii=False)); continue
        st, fu, body, cs = fetch.get(url)
        h = fetch.decode(body, cs)
        t = re.search(r"(?is)<title>(.*?)</title>", h)
        gen = "cafe24" if "cafe24" in h.lower() else ("godo" if "godo" in h.lower() else ("imweb" if "imweb" in h.lower() else ""))
        print(json.dumps([d, True, why, st, fu, len(h), (t.group(1).strip()[:80] if t else ""), gen], ensure_ascii=False))


def sitemap(start, kws, mx):
    seen, queue, urls = set(), [start], []
    while queue and len(seen) < mx:
        u = queue.pop(0)
        if u in seen:
            continue
        seen.add(u)
        st, fu, x = fetch_ok(u)
        if not x:
            continue
        locs = [urllib.parse.unquote(l.strip()) for l in re.findall(r"<loc>(.*?)</loc>", x, re.S)]
        print(f"# {u} -> {st}, {len(locs)} locs")
        if "<sitemapindex" in x:
            locs.sort(key=lambda l: 0 if re.search(r"prod|goods|item", l, re.I) else 1)
            queue.extend(locs)
        else:
            urls.extend(locs)
    for l in urls:
        if not kws or any(k.lower() in l.lower() for k in kws):
            print(l)
    print("TOTAL", len(urls))


def links(u, pat, tp):
    st, fu, h = fetch_ok(u)
    print("STATUS", st, fu, len(h or ""))
    if not h:
        return
    seen = set()
    for m in re.finditer(r'<a\b[^>]*href=["\']([^"\'#]+)["\'][^>]*>(.*?)</a>', h, re.S | re.I):
        x, t = m.group(1), re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", m.group(2)))).strip()
        alt = re.findall(r'alt=["\']([^"\']+)', m.group(2))
        t = (t + " " + " ".join(alt)).strip()
        if re.search(pat, x, re.I) and (not tp or re.search(tp, t)) and (x, t) not in seen:
            seen.add((x, t)); print(t[:80], "=>", urllib.parse.unquote(x)[:200])


def c24(u, pat):
    st, fu, h = fetch_ok(u)
    print("STATUS", st, len(h or ""))
    if not h:
        return
    names = {}
    for m in re.finditer(r'(?:product_no=|/product/[^"\'/]*/)(\d+)', h):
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


LABEL = re.compile(r"(화장품법에\s*따라[^\n|]{0,40}?성분|모든\s*성분|전\s*성분|전체\s*성분|함유\s*성분|성분\s*정보|All\s*Ingredients|INGREDIENTS)")


def page(u):
    st, fu, h = fetch_ok(u)
    print("STATUS", st, fu, len(h or ""))
    if not h:
        return
    t = fetch.text_of(h)
    title = re.search(r"(?is)<title>(.*?)</title>", h)
    print("TITLE:", title.group(1).strip()[:150] if title else None)
    og = re.search(r'og:title"\s+content="([^"]+)', h)
    if og:
        print("OG:", og.group(1))
    n = 0
    for m in LABEL.finditer(t):
        n += 1
        print(f"--- [{m.group(1)}] @{m.start()}")
        print(t[max(0, m.start() - 80): m.start() + 1800])
        if n >= 4:
            break
    for lab in ["용량", "중량", "기능성", "의약외품"]:
        for m in list(re.finditer(lab, t))[:2]:
            print(f"[{lab}]", t[m.start(): m.start() + 120].replace("\n", " / "))
    imgs = re.findall(r'<img[^>]+(?:ec-data-src|data-src|src)=["\']([^"\']+)["\']', h)
    det = [i for i in imgs if re.search(r"(?i)detail|web/upload|editor|NNEditor|product", i) and not re.search(r"(?i)icon|btn|logo|/small/|/tiny/|/medium/|/list/|/thumb", i)]
    print("IMGS:", len(imgs), "detail-like:", len(det))
    for i in det[:60]:
        print("  IMG", i)


def img(u, out):
    ok, why = fetch.robots(u)
    if not ok:
        print("BLOCKED", why); return
    st, fu, body, cs = fetch.get(u)
    print("STATUS", st, len(body))
    if st == 200:
        os.makedirs(os.path.dirname(out), exist_ok=True)
        open(out, "wb").write(body)


if __name__ == "__main__":
    a = sys.argv[1:]
    cmd = a[0]
    if cmd == "probe":
        probe(a[1:])
    elif cmd == "robots":
        print(fetch.robots(a[1]))
    elif cmd == "sitemap":
        kws = a[2].split(",") if len(a) > 2 and not a[2].startswith("--") else []
        mx = int(a[a.index("--max") + 1]) if "--max" in a else 6
        sitemap(a[1], kws, mx)
    elif cmd == "links":
        links(a[1], a[2] if len(a) > 2 else r".", a[3] if len(a) > 3 else "")
    elif cmd == "c24":
        c24(a[1], a[2] if len(a) > 2 else "")
    elif cmd == "page":
        for u in a[1:]:
            page(u)
    elif cmd == "img":
        img(a[1], a[2])
