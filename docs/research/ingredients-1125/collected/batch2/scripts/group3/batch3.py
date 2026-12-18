# 대상 URL 목록(TSV: id<TAB>url)을 도메인별로 순서대로(도메인 사이 병렬) 받고, 상품정보고시의 전성분 칸 후보를 JSONL로 남긴다.
# 뽑은 후보는 사람이(에이전트가) 다시 보고 시작·끝을 정한다. 사용: py -I batch3.py targets.tsv out.jsonl
import sys, os, re, json, collections, urllib.parse, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(__file__))
import f3

LABEL = re.compile(r"(화장품법에\s*따라\s*기재[^\n|]{0,30}?모든\s*성분|모든\s*성분|전\s*성분\s*(?:표기|정보|리스트)?|전체\s*성분\s*(?:리스트)?|All\s*Ingredients|INGREDIENTS)")
NEXT_LABEL = re.compile(r"\n\s*(용량|중량|용량 및 중량|제품 주요 사양|사용기한|사용기간|사용방법|제조국|제조업자|화장품제조업자|기능성|식품의약품안전처|사용할 때|사용 시|품질보증|소비자상담|제품주요사양)")


def extract(t):
    cands = []
    for m in LABEL.finditer(t):
        rest = t[m.end(): m.end() + 6000]
        rest = re.sub(r"^[\s|:：\-\]]*", "", rest)
        nl = NEXT_LABEL.search("\n" + rest)
        val = rest[: nl.start() - 1] if nl and nl.start() > 0 else rest[:3000]
        val = val.split("\n | \n")[0]
        val = re.sub(r"\s*\|\s*$", "", val.strip())
        val = re.sub(r"\s*\n\s*", " ", val).strip(" |")
        if val.count(",") >= 5 and len(val) > 40:
            cands.append(val)
        elif re.search(r"상세|참조|이미지|별도|확인", val[:60]):
            cands.append("REFER:" + val[:80])
    return cands


def field(t, label_pat, n=200):
    m = re.search(label_pat + r"\s*[|:：]?\s*\n?\s*([^\n]{1,%d})" % n, t)
    return m.group(1).strip(" |") if m else None


def run_host(items):
    out = []
    for pid, url in items:
        st, fu, h, src = f3.fetch_html(url)
        rec = {"id": pid, "url": url, "http": st, "src": src}
        if st != 200:
            rec["status"] = "blocked" if st is None else f"http_{st}"
            rec["why"] = h[:200] if isinstance(h, str) else ""
            out.append(rec); continue
        t = f3.text_of(h)
        title = re.search(r"(?is)<title>(.*?)</title>", h)
        rec.update(cache=f3.ckey(url), title=(title.group(1).strip()[:120] if title else None),
                   imgs=len(f3.detail_imgs(h, fu)))
        c = extract(t)
        rec["cands"] = c
        rec["volume"] = field(t, r"(?:용량\s*및\s*중량|용량\s*또는\s*중량|내용물의\s*용량\s*또는\s*중량)")
        rec["functional"] = field(t, r"(?:기능성\s*화장품[^\n|]{0,40}?(?:여부|유무)|기능성\s*유무|기능성\s*여부|심사\s*필\s*유무)")
        rec["status"] = "text" if any(not x.startswith("REFER:") for x in c) else ("refer" if c else "no_text")
        out.append(rec)
    return out


def main():
    src, dst = sys.argv[1], sys.argv[2]
    rows = [l.rstrip("\n").split("\t") for l in open(src, encoding="utf-8") if l.strip() and not l.startswith("#")]
    by = collections.OrderedDict()
    for pid, url in rows:
        by.setdefault(urllib.parse.urlsplit(url).netloc, []).append((pid, url))
    with cf.ThreadPoolExecutor(14) as ex, open(dst, "a", encoding="utf-8") as f:
        for res in ex.map(run_host, by.values()):
            for r in res:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
                print(r["id"], r["status"], r.get("imgs"), (r.get("title") or "")[:40], "|", (r.get("cands") or [""])[0][:70], "|", r.get("functional"), flush=True)


if __name__ == "__main__":
    main()
