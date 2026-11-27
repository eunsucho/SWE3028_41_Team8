# 대상 URL 목록(TSV: pcode<TAB>url)을 받아 도메인별로 순서대로 가져오고(도메인 사이는 병렬),
# 상품정보고시의 전성분 칸을 뽑아 JSONL로 남긴다. 뽑은 값은 사람이 다시 확인한다.
# 사용: py batch.py targets.tsv out.jsonl
import sys, os, re, json, hashlib, concurrent.futures as cf, collections
sys.path.insert(0, os.path.dirname(__file__))
import fetch

LABEL = re.compile(r"(화장품법에\s*따라\s*기재[^\n|]{0,30}?모든\s*성분|모든\s*성분|전\s*성분\s*(?:표기|정보|리스트)?|전체\s*성분\s*(?:리스트)?|성분\s*정보|All\s*Ingredients|INGREDIENTS|Ingredients)")
NEXT_LABEL = re.compile(r"\n\s*(용량|중량|용량 및 중량|제품 주요 사양|사용기한|사용기간|사용방법|제조국|제조업자|화장품제조업자|기능성|식품의약품안전처|사용할 때|사용 시|품질보증|소비자상담|제품주요사양)")


def field(t, label_pat, n=200):
    m = re.search(label_pat + r"\s*[|:：]?\s*\n?\s*([^\n]{1,%d})" % n, t)
    return m.group(1).strip(" |") if m else None


def extract(t):
    cands = []
    for m in LABEL.finditer(t):
        rest = t[m.end(): m.end() + 6000]
        rest = re.sub(r"^[\s|:：\-]*", "", rest)
        # 값: 다음 라벨 줄 전까지
        nl = NEXT_LABEL.search("\n" + rest)
        val = rest[: nl.start() - 1] if nl and nl.start() > 0 else rest[:3000]
        val = val.split("\n | \n")[0]
        val = re.sub(r"\s*\|\s*$", "", val.strip())
        val = re.sub(r"\s*\n\s*", " ", val).strip(" |")
        if (val.count(",") >= 5 and len(val) > 40) or (len(val) > 80 and val.startswith(("정제수", "물", "씨솔트", "에탄올", "변성알코올")) and not re.search(r"(니다|세요)[.!]", val[:300])):
            cands.append(val)
        elif re.search(r"상세|참조|이미지|별도", val[:60]):
            cands.append("REFER:" + val[:80])
    return cands


def run_host(items):
    out = []
    for pcode, url in items:
        ok, why = fetch.robots(url)
        rec = {"pcode": pcode, "url": url, "robots": why}
        if not ok:
            rec["status"] = "robots_blocked"; out.append(rec); continue
        st, fu, body, cs = fetch.get(url)
        h = fetch.decode(body, cs)
        key = hashlib.md5(url.encode()).hexdigest()[:12]
        open(os.path.join(fetch.SCRATCH, "cache", key + ".html"), "w", encoding="utf-8").write(h)
        t = fetch.text_of(h)
        title = re.search(r"(?is)<title>(.*?)</title>", h)
        rec.update(http=st, final=fu, cache=key, len=len(h), text_len=len(t),
                   imgs=len(re.findall(r"(?i)<img", h)),
                   title=(title.group(1).strip()[:120] if title else None))
        c = extract(t)
        rec["cands"] = c
        rec["volume"] = field(t, r"(?:용량\s*및\s*중량|용량\s*또는\s*중량|내용물의\s*용량\s*또는\s*중량|용량)")
        rec["functional"] = field(t, r"(?:기능성\s*화장품[^\n|]{0,40}?여부|기능성\s*유무|기능성\s*여부)")
        rec["status"] = "text" if any(not x.startswith("REFER:") for x in c) else ("refer_detail" if c else ("http_" + str(st) if st != 200 else "no_text"))
        out.append(rec)
    return out


def reparse(src):
    for l in open(src, encoding="utf-8"):
        r = json.loads(l)
        if "cache" not in r:
            print(json.dumps(r, ensure_ascii=False)); continue
        t = fetch.text_of(open(os.path.join(fetch.SCRATCH, "cache", r["cache"] + ".html"), encoding="utf-8").read())
        c = extract(t); r["cands"] = c
        r["volume"] = field(t, r"(?:용량\s*및\s*중량|용량\s*또는\s*중량|내용물의\s*용량\s*또는\s*중량|용량)")
        r["functional"] = field(t, r"(?:기능성\s*화장품[^\n|]{0,40}?여부|기능성\s*유무|기능성\s*여부)")
        r["status"] = "text" if any(not x.startswith("REFER:") for x in c) else ("refer_detail" if c else ("http_" + str(r.get("http")) if r.get("http") != 200 else "no_text"))
        print(json.dumps(r, ensure_ascii=False))


def main():
    if sys.argv[1] == "--reparse":
        return reparse(sys.argv[2])
    src, dst = sys.argv[1], sys.argv[2]
    rows = [l.rstrip("\n").split("\t") for l in open(src, encoding="utf-8") if l.strip() and not l.startswith("#")]
    by = collections.OrderedDict()
    for pcode, url in rows:
        import urllib.parse
        by.setdefault(urllib.parse.urlsplit(url).netloc, []).append((pcode, url))
    with cf.ThreadPoolExecutor(10) as ex, open(dst, "a", encoding="utf-8") as f:
        for res in ex.map(run_host, by.values()):
            for r in res:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
                print(r["pcode"], r["status"], r.get("http"), (r.get("title") or "")[:50], "|", (r.get("cands") or [""])[0][:80])


if __name__ == "__main__":
    main()
