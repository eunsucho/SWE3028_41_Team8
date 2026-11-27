# 공식몰 페이지 1건 가져오기: robots.txt 확인 → 도메인당 3.5초 간격 → HTML 캐시 → 전성분 근처 텍스트 출력
# 사용: py fetch.py URL [--kw 전성분,모든성분] [--ctx 1500] [--raw]
# 캐시·로그는 스크래치 폴더(SCRATCH 환경변수)에 둔다. 우회(UA 위장·쿠키·로그인)는 하지 않는다.
import sys, os, re, time, json, hashlib, html, urllib.request, urllib.robotparser, urllib.parse, ssl

SCRATCH = os.environ.get("SCRATCH") or r"C:\Users\eunsu\AppData\Local\Temp\claude\317ed082855200cd\469bbbed-a62e-4845-b5b5-4cf2073d4cb2\scratchpad\crawl"
os.makedirs(os.path.join(SCRATCH, "cache"), exist_ok=True)
os.makedirs(os.path.join(SCRATCH, "robots"), exist_ok=True)
os.makedirs(os.path.join(SCRATCH, "last"), exist_ok=True)
UA = "Mozilla/5.0 (compatible; dupilog-research/0.1; non-commercial student research)"
AGENTS = ["*", "Claude-User", "ClaudeBot", "anthropic-ai"]
CTX = ssl.create_default_context()


def wait(host):
    f = os.path.join(SCRATCH, "last", host)
    if os.path.exists(f):
        last = float(open(f).read() or 0)
        d = time.time() - last
        if d < 3.5:
            time.sleep(3.5 - d)
    open(f, "w").write(str(time.time()))


def get(url, timeout=25):
    url = urllib.parse.quote(url, safe=":/?&=%#+,;@!$'()*~")
    host = urllib.parse.urlsplit(url).netloc
    wait(host)
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9"})
    try:
        r = urllib.request.urlopen(req, timeout=timeout, context=CTX)
        body = r.read()
        return r.status, r.geturl(), body, r.headers.get_content_charset()
    except urllib.error.HTTPError as e:
        return e.code, url, e.read() if hasattr(e, "read") else b"", None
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
    sp = urllib.parse.urlsplit(url)
    host = sp.netloc
    rf = os.path.join(SCRATCH, "robots", host.replace(":", "_") + ".json")
    if os.path.exists(rf):
        info = json.load(open(rf, encoding="utf-8"))
    else:
        st, fu, body, cs = get(f"{sp.scheme}://{host}/robots.txt")
        txt = decode(body, cs) if st == 200 else ""
        info = {"host": host, "status": st, "text": txt[:20000]}
        json.dump(info, open(rf, "w", encoding="utf-8"), ensure_ascii=False)
    st = info["status"]
    if st in (401, 403):
        return False, f"robots.txt HTTP {st} (접근 거부로 보고 전면 금지 처리)"
    if st != 200 or "<html" in info["text"][:500].lower():
        return True, f"robots.txt 없음/HTML(HTTP {st}) → 제한 없음으로 봄"
    rp = urllib.robotparser.RobotFileParser()
    rp.parse(info["text"].splitlines())
    bad = [a for a in AGENTS if not rp.can_fetch(a, url)]
    if bad:
        return False, f"robots.txt Disallow for {bad}"
    return True, "robots.txt 허용"


def text_of(h):
    h = re.sub(r"(?is)<(script|style|noscript)[^>]*>.*?</\1>", " ", h)
    h = re.sub(r"(?i)<br\s*/?>|</(p|div|tr|li|h\d|table|dd|dt)>", "\n", h)
    h = re.sub(r"(?i)</t[dh]>", " | ", h)
    h = re.sub(r"<[^>]+>", " ", h)
    h = html.unescape(h)
    h = re.sub(r"[ \t\r\xa0]+", " ", h)
    h = re.sub(r"\n\s*\n+", "\n", h)
    return h


def main():
    a = sys.argv[1:]
    url = a[0]
    kws = ["전성분", "모든 성분", "모든성분", "전 성분"]
    ctx = 1500
    raw = "--raw" in a
    if "--kw" in a:
        kws = a[a.index("--kw") + 1].split(",")
    if "--ctx" in a:
        ctx = int(a[a.index("--ctx") + 1])
    ok, why = robots(url)
    log = {"t": time.strftime("%H:%M:%S"), "url": url, "robots_ok": ok, "robots": why}
    print("ROBOTS:", ok, why)
    if not ok:
        log["result"] = "robots_blocked"
        open(os.path.join(SCRATCH, "fetch_log.jsonl"), "a", encoding="utf-8").write(json.dumps(log, ensure_ascii=False) + "\n")
        return
    st, fu, body, cs = get(url)
    h = decode(body, cs)
    key = hashlib.md5(url.encode()).hexdigest()[:12]
    open(os.path.join(SCRATCH, "cache", key + ".html"), "w", encoding="utf-8").write(h)
    log.update(status=st, final=fu, length=len(h), cache=key)
    open(os.path.join(SCRATCH, "fetch_log.jsonl"), "a", encoding="utf-8").write(json.dumps(log, ensure_ascii=False) + "\n")
    print("STATUS:", st, "FINAL:", fu, "LEN:", len(h), "CACHE:", key)
    t = text_of(h)
    title = re.search(r"(?is)<title>(.*?)</title>", h)
    print("TITLE:", title.group(1).strip()[:150] if title else None)
    if raw:
        print(t[:ctx])
        return
    hits = 0
    for kw in kws:
        for m in re.finditer(re.escape(kw), t):
            hits += 1
            print(f"--- [{kw}] @{m.start()}")
            print(t[max(0, m.start() - 200): m.start() + ctx])
            if hits >= 4:
                break
        if hits >= 4:
            break
    if not hits:
        print("NO KEYWORD HIT. imgs:", len(re.findall(r"(?i)<img", h)), "text_len:", len(t))


if __name__ == "__main__":
    main()
