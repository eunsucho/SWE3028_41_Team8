# group5.csv 만들기: picks5.json의 각 항목에 대해 캐시한 공식 페이지 텍스트에서 전성분 줄을 그대로 잘라 CSV로 씀
# 항목 키: brand,name,volume,url,product_class,functional_types,active_ingredients,notes
#   after: 이 정규식 다음부터 찾음(선택) / start: 전성분 줄이 시작하는 글자(기본 '정제수')
#   ing: 직접 적은 전성분(OCR 행만) / strip_prefix: 줄 앞에 붙은 처방 코드 등 정규식(제거한 사실은 notes에 적음)
# 원문은 고치지 않는다: 줄바꿈→공백, 앞뒤 공백 정리만.
import sys, os, re, json, csv
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import f5

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, "..", "..", "group5.csv"))
COLS = "brand,name,volume,full_ingredients_raw,source_url,source_type,collected_at,collector,product_class,functional_types,mfds_report_seq,active_ingredients,danawa_pcode,evidence_file,notes".split(",")


def find_ing(t, start, after=None, endre=None):
    pos = 0
    if after:
        m = re.search(after, t)
        if not m:
            return None
        pos = m.end()
    rest = t[pos:]
    i = rest.find(start)
    if i < 0:
        return None
    seg = rest[i:]
    if endre:
        m = re.search(endre, seg)
        seg = seg[: m.start()] if m else seg.split("\n")[0]
    else:
        seg = seg.split("\n")[0]
    seg = re.sub(r"\s*\n\s*", " ", seg).strip(" |\t")
    return seg


def main():
    picks = json.load(open(os.path.join(HERE, "picks5.json"), encoding="utf-8"))
    rows, seen = [], set()
    for p in picks:
        if p.get("skip"):
            continue
        key = (p["brand"], p["name"])
        if key in seen:
            print("DUP", key)
            continue
        seen.add(key)
        if p.get("ing"):
            ing = p["ing"]
        else:
            ok, st, fu, h, why = f5.page(p["url"])
            if not ok or st != 200:
                print("FAIL fetch", p["url"], st, why)
                continue
            t = f5.text_of(h)
            ing = find_ing(t, p.get("start", "정제수"), p.get("after"), p.get("end"))
            if not ing or len(ing) < 30:
                print("FAIL ing", p["name"], p["url"])
                continue
        rows.append({
            "brand": p["brand"], "name": p["name"], "volume": p.get("volume", ""),
            "full_ingredients_raw": ing, "source_url": p["url"], "source_type": "official_mall",
            "collected_at": "2026-11-26", "collector": "group5",
            "product_class": p.get("product_class", "cosmetic"),
            "functional_types": p.get("functional_types", ""), "mfds_report_seq": "",
            "active_ingredients": p.get("active_ingredients", ""), "danawa_pcode": "",
            "evidence_file": p.get("evidence_file", ""), "notes": p.get("notes", ""),
        })
    def cell(c, v):
        v = re.sub(r"[\r\n]+", " ", str(v))
        if c == "full_ingredients_raw" or re.search(r'[",]', v):
            return '"' + v.replace('"', '""') + '"'
        return v

    with open(OUT, "w", encoding="utf-8", newline="") as fo:
        fo.write(",".join(COLS) + "\n")
        for r in rows:
            fo.write(",".join(cell(c, r[c]) for c in COLS) + "\n")
    print("ROWS", len(rows), "->", OUT)
    if "-v" in sys.argv:
        for r in rows:
            print("##", r["brand"], "|", r["name"], "|", r["volume"], "|", r["product_class"])
            print(r["full_ingredients_raw"][:120], "...", r["full_ingredients_raw"][-60:])


if __name__ == "__main__":
    main()
