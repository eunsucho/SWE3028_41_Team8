# agent5 공식몰 페이지 가져오기: robots.txt 확인(*, ClaudeBot, Claude-User, anthropic-ai) → 도메인당 3.5초 간격 → 스크래치 캐시
# 사용: py -I f5.py URL [--kw 전성분,모든 성분] [--ctx 1500] [--raw N] [--links pat]
# 우회(UA 위장·쿠키·로그인)는 하지 않는다.
import sys, os, re, time, json, hashlib, html, urllib.request, urllib.robotparser, urllib.parse, ssl
sys.stdout.reconfigure(encoding="utf-8")

SCRATCH = r"C:\Users\eunsu\AppData\Local\Temp\claude\317ed082855200cd\469bbbed-a62e-4845-b5b5-4cf2073d4cb2\scratchpad\agent5"
for d in ("cache", "robots", "last", "img"):
    os.makedirs(os.path.join(SCRATCH, d), exist_ok=True)
UA = "Mozilla/5.0 (compatible; dupilog-research/0.1; non-commercial student research)"
AGENTS = ["*", "Claude-User", "ClaudeBot", "anthropic-ai"]
CTX = ssl.create_default_context()
LOG = os.path.join(SCRATCH, "fetch_log.jsonl")


def wait(host):
    f = os.path.join(SCRATCH, "last", host.replace(":", "_"))
    if os.path.exists(f):
        try:
            last = float(open(f).read() or 0)
        except Exception:
            last = 0
        gap = 3.5
        rf = os.path.join(SCRATCH, "robots", host.replace(":", "_") + ".json")
        if os.path.exists(rf):
            m = re.search(r"(?im)^crawl-delay:\s*([\d.]+)", json.load(open(rf, encoding="utf-8")).get("text", ""))
            if m:
                gap = max(gap, float(m.group(1)) + 0.5)
        d = time.time() - last
        if d < gap:
            time.sleep(gap - d)
    open(f, "w").write(str(time.time()))


def get(url, timeout=30, accept=None):
    url = urllib.parse.quote(url, safe=":/?&=%#+,;@!$'()*~")
    host = urllib.parse.urlsplit(url).netloc
    wait(host)
    hd = {"User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9"}
    if accept:
        hd["Accept"] = accept
    req = urllib.request.Request(url, headers=hd)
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
    finally:
        open(os.path.join(SCRATCH, "last", host.replace(":", "_")), "w").write(str(time.time()))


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
        info = {"host": host, "status": st, "text": txt[:40000]}
        json.dump(info, open(rf, "w", encoding="utf-8"), ensure_ascii=False)
    st = info["status"]
    if st == 429 or (isinstance(st, int) and st >= 500):
        return False, f"robots.txt HTTP {st} (서버 오류·요청 제한 → 전면 금지로 처리)"
    if st in (401, 403):
        return False, f"robots.txt HTTP {st} (전면 금지 처리)"
    if st == -1:
        return False, "robots.txt 연결 실패"
    if st != 200 or "<html" in info["text"][:500].lower():
        return True, f"robots.txt 없음(HTTP {st}) → 제한 없음"
    sp2 = urllib.parse.urlsplit(url)
    path = sp2.path or "/"
    if sp2.query:
        path += "?" + sp2.query
    groups = parse_groups(info["text"])
    bad = []
    for a in AGENTS:
        rules = pick_group(groups, a)
        # 인코딩된 경로와 풀린 경로 모두 검사, 하나라도 막히면 막힘
        cands = {path, urllib.parse.unquote(path), urllib.parse.quote(urllib.parse.unquote(path), safe="/?&=%+,;@!$'()*~:")}
        if any(not allowed(rules, c) for c in cands):
            bad.append(a)
    if bad:
        return False, f"robots.txt Disallow for {bad}"
    return True, "robots.txt 허용"


def parse_groups(txt):
    """Google 방식: User-agent 묶음별 (allow/disallow, pattern) 목록"""
    groups, cur, last_ua = [], None, False
    for line in txt.splitlines():
        line = line.split("#", 1)[0].strip()
        if not line or ":" not in line:
            continue
        k, v = line.split(":", 1)
        k, v = k.strip().lower(), v.strip()
        if k == "user-agent":
            if not last_ua:
                cur = {"agents": [], "rules": []}
                groups.append(cur)
            cur["agents"].append(v.lower())
            last_ua = True
        elif k in ("allow", "disallow"):
            last_ua = False
            if cur is not None:
                cur["rules"].append((k, v))
        else:
            last_ua = False
    return groups


def pick_group(groups, agent):
    a = agent.lower()
    rules, best = [], -1
    for g in groups:
        for ga in g["agents"]:
            if ga != "*" and ga in a and len(ga) > best:
                best = len(ga)
    if best >= 0:
        for g in groups:
            if any(ga != "*" and ga in a and len(ga) == best for ga in g["agents"]):
                rules += g["rules"]
        return rules
    for g in groups:
        if "*" in g["agents"]:
            rules += g["rules"]
    return rules


def _rx(pat):
    end = pat.endswith("$")
    if end:
        pat = pat[:-1]
    r = "".join(".*" if ch == "*" else re.escape(ch) for ch in pat)
    return re.compile("^" + r + ("$" if end else ""))


def allowed(rules, path):
    best_len, verdict = -1, True
    for k, pat in rules:
        if pat == "":
            continue
        if _rx(pat).match(path):
            L = len(pat)
            if L > best_len or (L == best_len and k == "allow"):
                best_len, verdict = L, (k == "allow")
    return verdict


def text_of(h):
    h = re.sub(r"(?is)<(script|style|noscript)[^>]*>.*?</\1>", " ", h)
    h = re.sub(r"(?i)<br\s*/?>|</(p|div|tr|li|h\d|table|dd|dt|span)>", "\n", h)
    h = re.sub(r"(?i)</t[dh]>", " | ", h)
    h = re.sub(r"<[^>]+>", " ", h)
    h = html.unescape(h)
    h = re.sub(r"[ \t\r\xa0]+", " ", h)
    h = re.sub(r"\n\s*\n+", "\n", h)
    return h


def page(url, use_cache=True):
    """robots 확인 후 HTML 반환 (ok, status, final, html, why)"""
    ok, why = robots(url)
    log = {"t": time.strftime("%H:%M:%S"), "url": url, "robots_ok": ok, "robots": why}
    if not ok:
        log["result"] = "robots_blocked"
        open(LOG, "a", encoding="utf-8").write(json.dumps(log, ensure_ascii=False) + "\n")
        return False, None, url, "", why
    key = hashlib.md5(url.encode()).hexdigest()[:14]
    cf = os.path.join(SCRATCH, "cache", key + ".html")
    if use_cache and os.path.exists(cf):
        meta = json.load(open(cf + ".json", encoding="utf-8"))
        return True, meta["status"], meta["final"], open(cf, encoding="utf-8").read(), why
    st, fu, body, cs = get(url)
    h = decode(body, cs)
    open(cf, "w", encoding="utf-8").write(h)
    json.dump({"status": st, "final": fu, "url": url}, open(cf + ".json", "w", encoding="utf-8"))
    log.update(status=st, final=fu, length=len(h), cache=key)
    open(LOG, "a", encoding="utf-8").write(json.dumps(log, ensure_ascii=False) + "\n")
    return True, st, fu, h, why


def main():
    a = sys.argv[1:]
    url = a[0]
    kws = ["전성분", "모든 성분", "모든성분", "전 성분", "전체 성분"]
    ctx = 1500
    if "--kw" in a:
        kws = a[a.index("--kw") + 1].split(",")
    if "--ctx" in a:
        ctx = int(a[a.index("--ctx") + 1])
    ok, st, fu, h, why = page(url, use_cache="--nocache" not in a)
    print("ROBOTS:", ok, why)
    if not ok:
        return
    print("STATUS:", st, "FINAL:", fu, "LEN:", len(h))
    title = re.search(r"(?is)<title>(.*?)</title>", h)
    print("TITLE:", html.unescape(title.group(1)).strip()[:150] if title else None)
    if "--links" in a:
        pat = a[a.index("--links") + 1]
        seen = set()
        for l in re.findall(r'href=["\']([^"\']+)["\']', h):
            l = html.unescape(l)
            if re.search(pat, l, re.I) and l not in seen:
                seen.add(l)
                print(l)
        print("LINKS", len(seen))
        return
    t = text_of(h)
    if "--raw" in a:
        n = int(a[a.index("--raw") + 1])
        print(t[:n])
        return
    hits = 0
    for kw in kws:
        for m in re.finditer(re.escape(kw), t):
            hits += 1
            print(f"--- [{kw}] @{m.start()}")
            print(t[max(0, m.start() - 200): m.start() + ctx])
            if hits >= 3:
                break
        if hits >= 3:
            break
    if not hits:
        print("NO KEYWORD HIT. imgs:", len(re.findall(r"(?i)<img", h)), "text_len:", len(t))


if __name__ == "__main__":
    main()
