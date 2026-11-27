# agent4 수집 도구 (batch2). 지난 수집의 fetch.py 규칙을 그대로 따른다:
# 도메인마다 robots.txt 먼저(*, Claude-User, ClaudeBot, anthropic-ai 넷 중 하나라도 막으면 안 가져옴),
# 같은 도메인 요청 간격 3.5초, 로그인·쿠키·UA 위장 없음. 받은 HTML·이미지는 스크래치 폴더에만 둔다.
# 사용:
#   py -I a4.py robots URL
#   py -I a4.py sitemap https://dom/sitemap.xml [kw1,kw2] [--max N]
#   py -I a4.py list URL [이름정규식]          (cafe24 목록·검색 페이지에서 product_no·이름)
#   py -I a4.py links URL [href정규식] [텍스트정규식]
#   py -I a4.py page URL [--ctx N] [--raw N]    (전성분 후보·용량·기능성·상세 이미지 목록)
#   py -I a4.py img URL [이름]                  (이미지 1장 받기, 이미지 호스트 robots 확인)
import sys, os, re, time, json, hashlib, html, urllib.request, urllib.robotparser, urllib.parse, ssl

SCRATCH = r"C:\Users\eunsu\AppData\Local\Temp\claude\317ed082855200cd\469bbbed-a62e-4845-b5b5-4cf2073d4cb2\scratchpad\a4"
for d in ("cache", "robots", "last", "img"):
    os.makedirs(os.path.join(SCRATCH, d), exist_ok=True)
UA = "Mozilla/5.0 (compatible; dupilog-research/0.1; non-commercial student research)"
AGENTS = ["*", "Claude-User", "ClaudeBot", "anthropic-ai"]
CTX = ssl.create_default_context()
LOG = os.path.join(SCRATCH, "fetch_log.jsonl")


def log(**k):
    k["t"] = time.strftime("%H:%M:%S")
    open(LOG, "a", encoding="utf-8").write(json.dumps(k, ensure_ascii=False) + "\n")


def wait(host):
    f = os.path.join(SCRATCH, "last", host.replace(":", "_"))
    if os.path.exists(f):
        try:
            last = float(open(f).read() or 0)
        except Exception:
            last = 0
        d = time.time() - last
        if d < 3.5:
            time.sleep(3.5 - d)
    open(f, "w").write(str(time.time()))


def q(url):
    return urllib.parse.quote(url, safe=":/?&=%#+,;@!$'()*~")


def get(url, timeout=25):
    url = q(url)
    host = urllib.parse.urlsplit(url).netloc
    wait(host)
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9"})
    try:
        r = urllib.request.urlopen(req, timeout=timeout, context=CTX)
        body = r.read()
        return r.status, r.geturl(), body, r.headers.get_content_charset()
    except urllib.error.HTTPError as e:
        try:
            b = e.read()
        except Exception:
            b = b""
        return e.code, url, b, None
    except Exception as e:
        return -1, url, str(e).encode(), None


def decode(body, cs):
    for c in [cs, "utf-8", "cp949"]:
        if not c:
            continue
        try:
            return body.decode(c)
        except Exception:
            pass
    return body.decode("utf-8", "replace")


def robots(url):
    sp = urllib.parse.urlsplit(q(url))
    host = sp.netloc
    rf = os.path.join(SCRATCH, "robots", host.replace(":", "_") + ".json")
    if os.path.exists(rf):
        info = json.load(open(rf, encoding="utf-8"))
    else:
        st, fu, body, cs = get(f"{sp.scheme}://{host}/robots.txt")
        txt = decode(body, cs) if st == 200 else ""
        info = {"host": host, "status": st, "text": txt[:30000]}
        json.dump(info, open(rf, "w", encoding="utf-8"), ensure_ascii=False)
        log(kind="robots", host=host, status=st)
    st = info["status"]
    if st in (401, 403):
        return False, f"robots.txt HTTP {st} (전면 금지로 처리)"
    if st == -1:
        return False, "robots.txt 접속 실패 (가져오지 않음)"
    if st != 200 or "<html" in info["text"][:500].lower():
        return True, f"robots.txt 없음(HTTP {st}) → 제한 없음"
    rp = urllib.robotparser.RobotFileParser()
    rp.parse(info["text"].splitlines())
    path = sp.path + (("?" + sp.query) if sp.query else "")
    full = f"{sp.scheme}://{host}{path or '/'}"
    bad = [a for a in AGENTS if not rp.can_fetch(a, full)]
    if bad:
        return False, f"robots.txt Disallow for {bad}"
    return True, "robots.txt 허용"


def fetch_html(url, use_cache=True):
    key = hashlib.md5(q(url).encode()).hexdigest()[:12]
    p = os.path.join(SCRATCH, "cache", key + ".html")
    if use_cache and os.path.exists(p):
        return 200, url, open(p, encoding="utf-8").read(), key
    ok, why = robots(url)
    if not ok:
        log(kind="page", url=url, result="robots_blocked", why=why)
        return "BLOCKED", why, "", key
    st, fu, body, cs = get(url)
    h = decode(body, cs)
    if st == 200:
        open(p, "w", encoding="utf-8").write(h)
    log(kind="page", url=url, status=st, final=fu, length=len(h), cache=key)
    return st, fu, h, key


def text_of(h):
    h = re.sub(r"(?is)<(script|style|noscript)[^>]*>.*?</\1>", " ", h)
    h = re.sub(r"(?i)<br\s*/?>|</(p|div|tr|li|h\d|table|dd|dt|th)>", "\n", h)
    h = re.sub(r"(?i)</td>", " | ", h)
    h = re.sub(r"<[^>]+>", " ", h)
    h = html.unescape(h)
    h = re.sub(r"[ \t\r\xa0]+", " ", h)
    h = re.sub(r"\n\s*\n+", "\n", h)
    return h


KW = re.compile(r"(화장품법에\s*따라[^\n|]{0,40}성분|모든\s*성분|전\s*성분|전체\s*성분|All\s*Ingredients|INGREDIENTS)", re.I)


def cmd_page(a):
    url = a[0]
    ctx = int(a[a.index("--ctx") + 1]) if "--ctx" in a else 900
    st, fu, h, key = fetch_html(url, use_cache="--nocache" not in a)
    print("STATUS", st, "CACHE", key, "LEN", len(h))
    if st != 200:
        print(fu)
        return
    t = text_of(h)
    title = re.search(r"(?is)<title>(.*?)</title>", h)
    print("TITLE:", html.unescape(title.group(1).strip())[:150] if title else None)
    og = re.search(r'property="og:title"\s+content="([^"]*)"', h)
    if og:
        print("OG:", html.unescape(og.group(1))[:150])
    if "--raw" in a:
        n = int(a[a.index("--raw") + 1])
        print(t[:n])
        return
    hits = 0
    for m in KW.finditer(t):
        hits += 1
        print(f"--- [{m.group(0)}] @{m.start()}")
        print(t[max(0, m.start() - 120): m.start() + ctx])
        if hits >= 3:
            break
    for lab in ["용량", "중량", "기능성", "심사"]:
        for m in re.finditer(lab + r"[^\n]{0,80}", t):
            print("FIELD:", m.group(0)[:120])
            break
    # 상세 이미지 후보
    imgs = []
    for m in re.finditer(r'<img\b[^>]*?(?:ec-data-src|data-src|src)=["\']([^"\']+)["\']', h, re.I):
        s = m.group(1)
        if re.search(r"\.(jpe?g|png|gif|webp)", s, re.I) and not re.search(r"icon|btn|logo|common|layout|/skin|banner|sns|kakao|naver", s, re.I):
            if s not in imgs:
                imgs.append(s)
    print("IMGS", len(imgs))
    for s in imgs[:80]:
        print("  ", s[:200])
    if not hits:
        print("NO KEYWORD HIT. text_len:", len(t))


def cmd_img(a):
    url = a[0]
    if url.startswith("//"):
        url = "https:" + url
    name = a[1] if len(a) > 1 else hashlib.md5(url.encode()).hexdigest()[:12]
    ok, why = robots(url)
    print("ROBOTS", ok, why)
    if not ok:
        log(kind="img", url=url, result="robots_blocked", why=why)
        return
    st, fu, body, cs = get(url, timeout=40)
    ext = os.path.splitext(urllib.parse.urlsplit(url).path)[1] or ".jpg"
    p = os.path.join(SCRATCH, "img", name + ext.lower())
    if st == 200:
        open(p, "wb").write(body)
    log(kind="img", url=url, status=st, size=len(body), file=p)
    print("STATUS", st, "SIZE", len(body), "FILE", p)
    try:
        from PIL import Image
        im = Image.open(p)
        print("DIM", im.size)
    except Exception as e:
        print("PIL", e)


def cmd_sitemap(a):
    start = a[0]
    kws = a[1].split(",") if len(a) > 1 and not a[1].startswith("--") else []
    mx = int(a[a.index("--max") + 1]) if "--max" in a else 6
    seen, queue, urls = set(), [start], []
    while queue and len(seen) < mx:
        u = queue.pop(0)
        if u in seen:
            continue
        seen.add(u)
        st, fu, x, key = fetch_html(u)
        if st != 200:
            print("#", u, st, fu if st == "BLOCKED" else "")
            continue
        locs = [urllib.parse.unquote(html.unescape(l.strip())) for l in re.findall(r"<loc>(.*?)</loc>", x, re.S)]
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


def cmd_list(a):
    u = a[0]
    pat = a[1] if len(a) > 1 else ""
    st, fu, h, key = fetch_html(u)
    print("STATUS", st, len(h))
    if st != 200:
        print(fu)
        return
    names = {}
    for m in re.finditer(r'(?:product_no=|/product/[^"\'/]+/)(\d+)', h):
        n = m.group(1)
        seg = h[m.start(): m.end() + 1500]
        alts = re.findall(r'alt="([^"]{4,})"', seg[:800])
        txt = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", seg))).strip()
        href = re.search(r'href="([^"]*' + n + r'[^"]*)"', h[max(0, m.start() - 300): m.end() + 50])
        cand = (alts[0] if alts else "") + " | " + txt[:90]
        if n not in names or len(names[n][0]) < len(cand):
            names[n] = (cand, href.group(1) if href else "")
    for n, (c, hr) in names.items():
        if not pat or re.search(pat, c):
            print(n, c, "=>", urllib.parse.unquote(hr)[:160])


def cmd_links(a):
    u = a[0]
    pat = a[1] if len(a) > 1 else r"product|goods|shop|mall"
    tp = a[2] if len(a) > 2 else ""
    st, fu, h, key = fetch_html(u)
    print("STATUS", st, fu if st != 200 else "", len(h))
    seen = set()
    for m in re.finditer(r'<a\b[^>]*href=["\']([^"\'#]+)["\'][^>]*>(.*?)</a>', h, re.S | re.I):
        x, t = m.group(1), re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", m.group(2)))).strip()
        alt = re.findall(r'alt=["\']([^"\']+)', m.group(2))
        t = (t + " " + " ".join(alt)).strip()
        if re.search(pat, x, re.I) and (not tp or re.search(tp, t)) and (x, t) not in seen:
            seen.add((x, t))
            print(t[:80], "=>", urllib.parse.unquote(x)[:200])


if __name__ == "__main__":
    c, rest = sys.argv[1], sys.argv[2:]
    if c == "robots":
        for u in rest:
            print(u, robots(u))
    else:
        {"page": cmd_page, "img": cmd_img, "sitemap": cmd_sitemap, "list": cmd_list, "links": cmd_links}[c](rest)
