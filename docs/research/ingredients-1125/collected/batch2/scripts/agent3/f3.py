# agent3 수집 도구 (batch2). 지난번 scripts/fetch.py와 같은 규칙:
# robots.txt 먼저(*, Claude-User, ClaudeBot, anthropic-ai 모두 허용일 때만), 같은 도메인 3.5초 간격(프로세스 사이도 파일 잠금),
# 로그인·쿠키·UA 위장·CAPTCHA 우회 없음. HTML·이미지 캐시는 스크래치 폴더에만 둔다.
# 사용:
#   py -I f3.py robots URL
#   py -I f3.py page URL [--kw a,b] [--ctx N] [--raw]      전성분 근처 텍스트
#   py -I f3.py links URL [href정규식] [텍스트정규식]        링크 목록
#   py -I f3.py sitemap URL [kw1,kw2] [--max N]               sitemap 안의 URL
#   py -I f3.py imgs URL [정규식]                              상세 이미지 URL 목록
#   py -I f3.py dl IMGURL NAME                                 이미지 1장 받기(이미지 호스트 robots 확인)
import sys, os, re, time, json, hashlib, html, urllib.request, urllib.robotparser, urllib.parse, ssl

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
SCRATCH = os.environ.get("SCRATCH3") or r"C:\Users\eunsu\AppData\Local\Temp\claude\317ed082855200cd\469bbbed-a62e-4845-b5b5-4cf2073d4cb2\scratchpad\agent3"
for d in ("cache", "robots", "last", "img"):
    os.makedirs(os.path.join(SCRATCH, d), exist_ok=True)
UA = "Mozilla/5.0 (compatible; dupilog-research/0.1; non-commercial student research)"
AGENTS = ["*", "Claude-User", "ClaudeBot", "anthropic-ai"]
CTX = ssl.create_default_context()
GAP = 3.5


def wait(host):
    f = os.path.join(SCRATCH, "last", host.replace(":", "_"))
    lock = f + ".lock"
    while True:
        try:
            fd = os.open(lock, os.O_CREAT | os.O_EXCL)
            os.close(fd)
            break
        except FileExistsError:
            try:
                if time.time() - os.path.getmtime(lock) > 60:
                    os.remove(lock)
            except Exception:
                pass
            time.sleep(0.3)
    try:
        if os.path.exists(f):
            last = float(open(f).read() or 0)
            d = time.time() - last
            if d < GAP:
                time.sleep(GAP - d)
        open(f, "w").write(str(time.time()))
    finally:
        os.remove(lock)


def q(url):
    return urllib.parse.quote(url, safe=":/?&=%#+,;@!$'()*~")


def get(url, timeout=25, binary=False):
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


def log(rec):
    rec["t"] = time.strftime("%H:%M:%S")
    open(os.path.join(SCRATCH, "fetch_log.jsonl"), "a", encoding="utf-8").write(json.dumps(rec, ensure_ascii=False) + "\n")


def robots(url):
    sp = urllib.parse.urlsplit(q(url))
    host = sp.netloc
    rf = os.path.join(SCRATCH, "robots", host.replace(":", "_") + ".json")
    if os.path.exists(rf):
        info = json.load(open(rf, encoding="utf-8"))
    else:
        st, fu, body, cs = get(f"{sp.scheme}://{host}/robots.txt")
        txt = decode(body, cs) if st == 200 else ""
        info = {"host": host, "status": st, "final": fu, "text": txt[:30000]}
        json.dump(info, open(rf, "w", encoding="utf-8"), ensure_ascii=False)
        log({"robots": host, "status": st})
    st = info["status"]
    if st in (401, 403):
        return False, f"robots.txt HTTP {st} -> 전면 금지 처리"
    if st == -1:
        return False, "robots.txt 접속 실패 -> 가져오지 않음"
    if st != 200 or "<html" in info["text"][:500].lower():
        return True, f"robots.txt 없음(HTTP {st}) -> 제한 없음"
    rp = urllib.robotparser.RobotFileParser()
    rp.parse(info["text"].splitlines())
    path = q(url)
    bad = [a for a in AGENTS if not rp.can_fetch(a, path)]
    if bad:
        return False, f"robots Disallow {bad}"
    return True, "robots 허용"


def ckey(url):
    return hashlib.md5(q(url).encode()).hexdigest()[:12]


def fetch_html(url, use_cache=True):
    p = os.path.join(SCRATCH, "cache", ckey(url) + ".html")
    if use_cache and os.path.exists(p):
        return 200, url, open(p, encoding="utf-8").read(), "cache"
    ok, why = robots(url)
    if not ok:
        log({"url": url, "result": "robots_blocked", "why": why})
        return None, url, why, "blocked"
    st, fu, body, cs = get(url)
    h = decode(body, cs)
    if st == 200:
        open(p, "w", encoding="utf-8").write(h)
    log({"url": url, "status": st, "final": fu, "len": len(h)})
    return st, fu, h, "net"


def text_of(h):
    h = re.sub(r"(?is)<(script|style|noscript)[^>]*>.*?</\1>", " ", h)
    h = re.sub(r"(?i)<br\s*/?>|</(p|div|tr|li|h\d|table|dd|dt)>", "\n", h)
    h = re.sub(r"(?i)</t[dh]>", " | ", h)
    h = re.sub(r"<[^>]+>", " ", h)
    h = html.unescape(h)
    h = re.sub(r"[ \t\r\xa0]+", " ", h)
    h = re.sub(r"\n\s*\n+", "\n", h)
    return h


def cmd_page(a):
    url = a[0]
    kws = ["화장품법에", "전성분", "모든 성분", "모든성분", "전 성분", "전체성분", "전체 성분"]
    ctx = 1500
    if "--kw" in a:
        kws = a[a.index("--kw") + 1].split(",")
    if "--ctx" in a:
        ctx = int(a[a.index("--ctx") + 1])
    st, fu, h, src = fetch_html(url)
    print("STATUS:", st, src, "FINAL:", fu, "LEN:", len(h) if st else 0)
    if not st or st != 200:
        print(h[:300] if isinstance(h, str) else "")
        return
    t = text_of(h)
    title = re.search(r"(?is)<title>(.*?)</title>", h)
    print("TITLE:", title.group(1).strip()[:150] if title else None)
    if "--raw" in a:
        print(t[:ctx])
        return
    hits = 0
    for kw in kws:
        for m in re.finditer(re.escape(kw), t):
            hits += 1
            print(f"--- [{kw}] @{m.start()}")
            print(t[max(0, m.start() - 150): m.start() + ctx])
            if hits >= 3:
                break
        if hits >= 3:
            break
    if not hits:
        print("NO KEYWORD HIT. imgs:", len(re.findall(r"(?i)<img", h)), "text_len:", len(t))


def cmd_links(a):
    u = a[0]
    pat = a[1] if len(a) > 1 else r"product"
    tp = a[2] if len(a) > 2 else ""
    st, fu, h, src = fetch_html(u)
    print("STATUS", st, src, fu)
    if st != 200:
        print(h[:200]); return
    seen = set()
    for m in re.finditer(r'<a\b[^>]*href=["\']([^"\'#]+)["\'][^>]*>(.*?)</a>', h, re.S | re.I):
        x, t = m.group(1), re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", m.group(2)))).strip()
        alt = re.findall(r'alt=["\']([^"\']+)', m.group(2))
        t = (t + " " + " ".join(alt)).strip()
        if re.search(pat, x, re.I) and (not tp or re.search(tp, t + " " + urllib.parse.unquote(x))) and x not in seen:
            seen.add(x); print(t[:70], "=>", urllib.parse.unquote(x)[:200])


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
        st, fu, x, src = fetch_html(u)
        if st != 200:
            print("FAIL", u, st, (x or "")[:100]); continue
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


def detail_imgs(h, base):
    # cafe24 상세 영역 우선
    m = re.search(r'(?is)(id="prdDetail"|class="[^"]*(?:detail|cont)[^"]*").*', h)
    seg = h[m.start():] if m else h
    out = []
    for s in re.findall(r'(?i)<img[^>]+(?:ec-data-src|data-src|src)=["\']([^"\']+)["\']', seg):
        u = urllib.parse.urljoin(base, html.unescape(s))
        if u not in out and not re.search(r"(?i)icon|btn|logo|\.gif$|blank", u):
            out.append(u)
    return out


def cmd_imgs(a):
    url = a[0]
    pat = a[1] if len(a) > 1 else ""
    st, fu, h, src = fetch_html(url)
    if st != 200:
        print("FAIL", st); return
    for i, u in enumerate(detail_imgs(h, fu)):
        if not pat or re.search(pat, u, re.I):
            print(i, urllib.parse.unquote(u))


def cmd_dl(a):
    u, name = a[0], a[1]
    ok, why = robots(u)
    print("ROBOTS", ok, why)
    if not ok:
        log({"img": u, "result": "robots_blocked"}); return
    st, fu, body, cs = get(u, binary=True)
    p = os.path.join(SCRATCH, "img", name)
    if st == 200:
        open(p, "wb").write(body)
    log({"img": u, "status": st, "len": len(body), "file": name})
    print("STATUS", st, len(body), p)


if __name__ == "__main__":
    c, a = sys.argv[1], sys.argv[2:]
    if c == "robots":
        print(robots(a[0]))
    elif c == "page":
        cmd_page(a)
    elif c == "links":
        cmd_links(a)
    elif c == "sitemap":
        cmd_sitemap(a)
    elif c == "imgs":
        cmd_imgs(a)
    elif c == "dl":
        cmd_dl(a)
