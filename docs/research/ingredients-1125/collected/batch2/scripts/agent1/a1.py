# agent1 helper: 지난 수집의 fetch.py(robots 확인·도메인당 3.5초 간격·고정 UA)를 그대로 쓰고,
# 상세 이미지 목록 뽑기 / 이미지 1장 받기 / 이미지 자르기·확대를 더한다.
# 사용:
#   py -I a1.py page URL            -> robots 확인, HTML 캐시, 제목·고시표 텍스트·상세 이미지 목록 출력
#   py -I a1.py img URL NAME        -> 이미지 호스트 robots 확인 후 1장 받아 SCRATCH/img/NAME 저장
#   py -I a1.py info NAME           -> 이미지 크기
#   py -I a1.py tiles NAME H [W]    -> 세로 H px씩 잘라 폭 W로 맞춘 조각 저장 (NAME_t00.png ...)
#   py -I a1.py crop NAME x0 y0 x1 y1 SCALE OUT -> 영역 잘라 SCALE배 확대
import sys, os, re, html, hashlib, json, urllib.parse
sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # -I는 PYTHONIOENCODING을 무시함
FETCH_DIR = r"C:\Users\eunsu\Desktop\2026\dupilog\docs\research\ingredients-1125\collected\scripts"
os.environ.setdefault("SCRATCH", r"C:\Users\eunsu\AppData\Local\Temp\claude\317ed082855200cd\469bbbed-a62e-4845-b5b5-4cf2073d4cb2\scratchpad\agent1")
sys.path.insert(0, FETCH_DIR)
import fetch  # noqa: E402

S = fetch.SCRATCH
IMG = os.path.join(S, "img")
os.makedirs(IMG, exist_ok=True)
LOG = os.path.join(S, "a1_log.jsonl")


def log(**k):
    open(LOG, "a", encoding="utf-8").write(json.dumps(k, ensure_ascii=False) + "\n")


def page(url, show_text=0):
    ok, why = fetch.robots(url)
    print("ROBOTS:", ok, why)
    if not ok:
        log(kind="page", url=url, robots=why, result="blocked"); return
    key = hashlib.md5(url.encode()).hexdigest()[:12]
    cp = os.path.join(S, "cache", key + ".html")
    if os.path.exists(cp):
        h = open(cp, encoding="utf-8").read(); st = "cache"
    else:
        st, fu, body, cs = fetch.get(url)
        h = fetch.decode(body, cs)
        open(cp, "w", encoding="utf-8").write(h)
    log(kind="page", url=url, robots=why, status=st, cache=key, len=len(h))
    print("STATUS:", st, "LEN:", len(h), "CACHE:", key)
    t = re.search(r"(?is)<title>(.*?)</title>", h)
    print("TITLE:", t.group(1).strip()[:150] if t else None)
    tx = fetch.text_of(h)
    for kw in ["모든 성분", "모든성분", "전성분", "전 성분", "기능성", "용량", "중량"]:
        for m in list(re.finditer(re.escape(kw), tx))[:2]:
            print(f"--[{kw}]", tx[max(0, m.start() - 60): m.start() + 220].replace("\n", " / "))
    if show_text:
        print(tx[:show_text])
    # 상세 이미지: cafe24 #prdDetail 이후 구간 우선
    i = h.find('id="prdDetail"')
    seg = h[i:] if i >= 0 else h
    srcs = []
    for m in re.finditer(r'<img\b[^>]*?(?:ec-data-src|data-src|src)=["\']([^"\']+)["\']', seg, re.I):
        s = m.group(1)
        if re.search(r"(icon|btn|logo|blank|spacer|\.gif)", s, re.I):
            continue
        s = urllib.parse.urljoin(url, html.unescape(s))
        if s not in srcs:
            srcs.append(s)
    print("DETAIL IMGS:", len(srcs))
    for n, s in enumerate(srcs[:80]):
        print(n, s)


def img(url, name):
    ok, why = fetch.robots(url)
    print("ROBOTS:", ok, why)
    if not ok:
        log(kind="img", url=url, robots=why, result="blocked"); return
    p = os.path.join(IMG, name)
    if not os.path.exists(p):
        st, fu, body, cs = fetch.get(url, timeout=40)
        if st != 200:
            print("HTTP", st); log(kind="img", url=url, status=st); return
        open(p, "wb").write(body)
        log(kind="img", url=url, robots=why, status=st, file=name, bytes=len(body))
    from PIL import Image
    im = Image.open(p)
    print("SAVED", p, im.size)


def tiles(name, H, W=None):
    from PIL import Image
    im = Image.open(os.path.join(IMG, name)).convert("RGB")
    w, h = im.size
    base = os.path.splitext(name)[0]
    n = 0
    for y in range(0, h, H):
        c = im.crop((0, y, w, min(h, y + H)))
        if W and W != w:
            c = c.resize((W, int(c.size[1] * W / w)), Image.LANCZOS)
        c.save(os.path.join(IMG, f"{base}_t{n:02d}.png")); n += 1
    print("size", (w, h), "tiles", n)


def crop(name, x0, y0, x1, y1, sc, out):
    from PIL import Image
    im = Image.open(os.path.join(IMG, name)).convert("RGB")
    c = im.crop((x0, y0, x1, y1))
    c = c.resize((int(c.size[0] * sc), int(c.size[1] * sc)), Image.LANCZOS)
    c.save(os.path.join(IMG, out)); print("saved", out, c.size)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "page":
        page(a[1], int(a[2]) if len(a) > 2 else 0)
    elif a[0] == "img":
        img(a[1], a[2])
    elif a[0] == "info":
        from PIL import Image
        print(Image.open(os.path.join(IMG, a[1])).size)
    elif a[0] == "tiles":
        tiles(a[1], int(a[2]), int(a[3]) if len(a) > 3 else None)
    elif a[0] == "crop":
        crop(a[1], *map(int, a[2:6]), float(a[6]), a[7])
