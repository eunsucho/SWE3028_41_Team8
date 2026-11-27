# 캐시된 상세 HTML에서 전성분 칸 값을 그대로 잘라 후보로 남긴다 (사람이 다시 확인).
# 줄바꿈(<br>, 개행)만 공백으로 바꾸고 글자는 고치지 않는다.
# 사용: py -I extract.py urls.txt out.jsonl
import sys, os, re, html, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tool

LAB = re.compile(r"(화장품법.{0,30}?모든\s*성분|모든\s*성분|전\s*성분|전체\s*성분|주요\s*성분|함유\s*성분|Ingredients?)", re.I)
VOL = re.compile(r"^(내용물의\s*)?(용량|중량)(\s*(및|또는)\s*(중량|용량))?\s*[:：]?\s*$")
FUN = re.compile(r"기능성")


def lines_of(h):
    h = re.sub(r"(?is)<(script|style|noscript)[^>]*>.*?</\1>", " ", h)
    h = re.sub(r"(?is)<!--.*?-->", " ", h)
    h = re.sub(r"(?i)<br\s*/?>", " ", h)
    h = re.sub(r"(?i)</(p|div|tr|li|h\d|table|dd|dt|ul|td|th|button|strong|span)>|<(td|th|p|li|div|tr)\b[^>]*>", "\n", h)
    h = re.sub(r"<[^>]+>", " ", h)
    h = html.unescape(h)
    out = []
    for l in h.split("\n"):
        l = re.sub(r"[ \t\r\xa0　]+", " ", l).strip()
        if l:
            out.append(l)
    return out


def extract(h):
    L = lines_of(h)
    cands = []
    for i, l in enumerate(L):
        m = LAB.search(l)
        if not m or len(l) > 400 and m.start() > 40:
            continue
        rest = l[m.end():].strip(" :：|-")
        pool = ([rest] if rest else []) + L[i + 1: i + 12]
        for p in pool:
            if p.count(",") >= 5 and len(p) > 40:
                cands.append({"label": l[:60], "value": p})
                break
    seen, uniq = set(), []
    for c in cands:
        if c["value"] not in seen:
            seen.add(c["value"]); uniq.append(c)
    vol = None
    for i, l in enumerate(L):
        if VOL.match(l) and i + 1 < len(L) and len(L[i + 1]) < 60:
            vol = L[i + 1]; break
    fun = None
    for i, l in enumerate(L):
        if FUN.search(l) and len(l) < 60 and i + 1 < len(L) and len(L[i + 1]) < 80 and ("여부" in l or "심사" in l or "유무" in l):
            fun = L[i + 1]; break
    return uniq, vol, fun


if __name__ == "__main__":
    urls = [l.strip() for l in open(sys.argv[1], encoding="utf-8") if l.strip() and not l.startswith("#")]
    with open(sys.argv[2], "w", encoding="utf-8") as f:
        for u in urls:
            h = tool.cache_get(u)
            if h is None:
                print("NOCACHE", u); continue
            c, v, fn = extract(h)
            t = re.search(r"(?is)<title>(.*?)</title>", h)
            rec = {"url": u, "title": html.unescape(t.group(1).strip()) if t else None, "cands": c, "volume": v, "functional": fn}
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
            print(len(c), v, fn, rec["title"])
