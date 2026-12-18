# group4 CSV 만들기. 사람이 확인한 "어디서부터 어디까지가 전성분인지"(시작·끝 정규식)로
# 캐시한 공식몰 HTML 텍스트에서 그 구간을 그대로 잘라 쓴다. 성분 순서·표기는 고치지 않고 줄바꿈만 공백으로 바꾼다.
# 이미지에서 옮겨 적은 행(ocr)은 picks_ocr.py의 OCR 목록을 그대로 쓴다.
# 사용: py -I -X utf8 build.py [--check]
import sys, os, re, json, csv, io
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import a4
from picks_text import PICKS
try:
    from picks_ocr import OCR
except ImportError:
    OCR = []

OUT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "group4.csv"))
COLS = ["brand", "name", "volume", "full_ingredients_raw", "source_url", "source_type", "collected_at", "collector",
        "product_class", "functional_types", "mfds_report_seq", "active_ingredients", "danawa_pcode", "evidence_file", "notes"]
RES = [os.path.join(a4.SCRATCH, f) for f in ("r1.jsonl", "r2.jsonl", "r3.jsonl", "r4.jsonl", "r5.jsonl", "r6.jsonl", "r7.jsonl")]


def rows_index():
    idx = []
    for f in RES:
        if os.path.exists(f):
            for l in open(f, encoding="utf-8"):
                r = json.loads(l)
                if r.get("status") == 200:
                    idx.append((r["url"], r["cache"]))
    return idx


def cut(text, start, end, nth=0):
    ms = list(re.finditer(start, text))
    if len(ms) <= nth:
        raise ValueError("start not found: " + start)
    s = ms[nth].end()
    me = re.compile(end).search(text, s)
    if not me:
        raise ValueError("end not found: " + end)
    v = text[s: me.start()]
    # 줄바꿈·연속 공백만 공백 하나로 (글자·순서는 그대로)
    return re.sub(r"\s+", " ", v).strip()


def main():
    check = "--check" in sys.argv
    idx = rows_index()
    out, seen = [], set()
    for p in PICKS:
        hits = [(u, c) for u, c in idx if re.search(p["u"], u)]
        if not hits:
            print("NO PAGE", p["u"]); continue
        u, c = hits[0]
        t = a4.text_of(open(os.path.join(a4.SCRATCH, "cache", c + ".html"), encoding="utf-8").read())
        try:
            v = cut(t, p["start"], p["end"], p.get("nth", 0))
        except ValueError as e:
            print("FAIL", p["name"], e); continue
        out.append(dict(brand=p["brand"], name=p["name"], volume=p.get("volume", ""), full_ingredients_raw=v,
                        source_url=u, product_class=p.get("pc", "cosmetic"), functional_types=p.get("ft", ""),
                        notes=p.get("notes", "")))
    for o in OCR:
        out.append(dict(o))
    w = io.StringIO()
    cw = csv.DictWriter(w, fieldnames=COLS, quoting=csv.QUOTE_MINIMAL, lineterminator="\n")
    cw.writeheader()
    for o in out:
        key = (o["brand"], o["name"])
        if key in seen:
            print("DUP", key); continue
        seen.add(key)
        row = {k: "" for k in COLS}
        row.update(o)
        row.update(source_type="official_mall", collected_at="2026-11-26", collector="group4")
        row["full_ingredients_raw"] = row["full_ingredients_raw"].replace("\n", " ")
        cw.writerow(row)
        if check:
            v = row["full_ingredients_raw"]
            print(f"{row['brand']} | {row['name']} | {row['volume']} | {row['product_class']} | n={v.count(',')+1} | {v[:50]} ... {v[-60:]}")
    s = w.getvalue()
    # 전성분 칸은 늘 큰따옴표로 감싼다(템플릿 규칙)
    lines = s.split("\n")
    rdr = csv.reader(io.StringIO(s))
    w2 = io.StringIO()
    for i, rec in enumerate(rdr):
        if i == 0:
            w2.write(",".join(rec) + "\n"); continue
        cells = []
        for j, x in enumerate(rec):
            if j == 3 or any(ch in x for ch in ',"\n'):
                cells.append('"' + x.replace('"', '""') + '"')
            else:
                cells.append(x)
        w2.write(",".join(cells) + "\n")
    open(OUT, "w", encoding="utf-8", newline="").write(w2.getvalue())
    print("WROTE", OUT, len(seen), "rows")


if __name__ == "__main__":
    main()
