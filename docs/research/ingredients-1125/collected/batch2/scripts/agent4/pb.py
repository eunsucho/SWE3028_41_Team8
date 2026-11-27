# 상품 URL 목록(한 줄에 URL 하나, 또는 '메모<TAB>URL')을 도메인별로 순서대로(도메인 사이는 병렬) 받아
# 전성분 텍스트 후보·용량·기능성 표기·상세 이미지 수를 JSONL로 남긴다. 값은 사람이 다시 확인한다.
# 사용: py -I -X utf8 pb.py targets.txt out.jsonl
import sys, os, re, json, collections, urllib.parse, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import a4

LABEL = re.compile(r"(화장품법에\s*따라\s*기재[^\n|]{0,30}?성분|모든\s*성분|전\s*성분(?:\s*(?:표기|정보|리스트))?|전체\s*성분(?:\s*리스트)?|All\s*Ingredients|INGREDIENTS)", re.I)
NEXT = re.compile(r"\n\s*\|?\s*(용량|중량|사용기한|사용기간|사용방법|사용 방법|제조국|제조업자|화장품제조업자|화장품책임판매업자|기능성|식품의약품안전처|사용할\s*때|사용 시|주의사항|품질보증|소비자상담|제품\s*주요\s*사양|\[)")


def extract(t):
    out = []
    for m in LABEL.finditer(t):
        rest = re.sub(r"^[\s|:：\-\]]*", "", t[m.end(): m.end() + 8000])
        nl = NEXT.search("\n" + rest)
        val = rest[: nl.start() - 1] if nl and nl.start() > 0 else rest[:4000]
        val = re.sub(r"\s*\n\s*", " ", val.strip()).strip(" |")
        if val.count(",") >= 5 and len(val) > 40:
            out.append(val)
        elif re.search(r"상세|참조|이미지|별도|확인", val[:60]):
            out.append("REFER:" + val[:80])
    return out


def field(t, pat, n=120):
    m = re.search(pat + r"\s*[|:：]?\s*\n?\s*([^\n]{1,%d})" % n, t)
    return m.group(1).strip(" |") if m else None


def detail_imgs(h):
    # 상세 설명 영역(cafe24: prdDetail / ec-base-detail / cont) 우선
    m = re.search(r'(?is)(id="prdDetail"|class="[^"]*(?:prdDetail|detailArea|goods_detail|xans-product-detail|cont)[^"]*").*', h)
    seg = h[m.start():] if m else h
    imgs = []
    for s in re.findall(r'<img\b[^>]*?(?:ec-data-src|data-src|src)=["\']([^"\']+)["\']', seg, re.I):
        if re.search(r"\.(jpe?g|png|gif|webp)", s, re.I) and not re.search(r"icon|btn|logo|/skin|sns|kakao|naver|common", s, re.I):
            if s not in imgs:
                imgs.append(s)
    return imgs


def run(items):
    res = []
    for memo, url in items:
        st, fu, h, key = a4.fetch_html(url)
        r = {"memo": memo, "url": url, "status": st, "cache": key}
        if st == 200:
            t = a4.text_of(h)
            ti = re.search(r'property="og:title"\s+content="([^"]*)"', h) or re.search(r"(?is)<title>(.*?)</title>", h)
            r["title"] = a4.html.unescape(ti.group(1)).strip()[:140] if ti else None
            r["cands"] = extract(t)
            r["volume"] = field(t, r"(?:용량\s*및\s*중량|용량\s*또는\s*중량|내용물의\s*용량\s*또는\s*중량|용량)")
            r["functional"] = field(t, r"(?:식품의약품안전처\s*심사[^\n|]{0,20}|기능성\s*화장품[^\n|]{0,40}?(?:여부|유무)|기능성\s*유무|기능성\s*여부)")
            r["imgs"] = detail_imgs(h)
            r["kind"] = "text" if any(not c.startswith("REFER:") for c in r["cands"]) else "image"
        else:
            r["why"] = fu
        res.append(r)
    return res


def main():
    src, dst = sys.argv[1], sys.argv[2]
    rows = []
    for l in open(src, encoding="utf-8"):
        l = l.strip()
        if not l or l.startswith("#"):
            continue
        memo, url = (l.split("\t", 1) if "\t" in l else ("", l))
        rows.append((memo, url))
    by = collections.OrderedDict()
    for memo, url in rows:
        by.setdefault(urllib.parse.urlsplit(url).netloc, []).append((memo, url))
    with cf.ThreadPoolExecutor(12) as ex, open(dst, "a", encoding="utf-8") as f:
        for res in ex.map(run, by.values()):
            for r in res:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
                c = [x for x in r.get("cands", []) if not x.startswith("REFER:")]
                print(r["status"], r.get("kind"), "|", (r.get("title") or "")[:45], "|", r.get("volume"), "|", r.get("functional"), "| imgs", len(r.get("imgs", [])), "|", (c[0][:60] if c else (r.get("cands") or [""])[0][:60]), "|", urllib.parse.unquote(r["url"])[-60:])


if __name__ == "__main__":
    main()
