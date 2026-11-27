# 캐시한 페이지 텍스트에서 키워드 주변 보기. 사용: py -I view3.py results.jsonl id [kw정규식] [ctx]
import sys, os, re, json
sys.path.insert(0, os.path.dirname(__file__))
import f3

src, pid = sys.argv[1], sys.argv[2]
kw = sys.argv[3] if len(sys.argv) > 3 else r"화장품법에|전성분|모든\s*성분|전체\s*성분|All Ingredients"
ctx = int(sys.argv[4]) if len(sys.argv) > 4 else 1200
for l in open(src, encoding="utf-8"):
    r = json.loads(l)
    if r["id"] != pid:
        continue
    h = open(os.path.join(f3.SCRATCH, "cache", r["cache"] + ".html"), encoding="utf-8").read()
    t = f3.text_of(h)
    print("TITLE", r.get("title"), "URL", r["url"])
    for m in re.finditer(kw, t):
        print(f"--- @{m.start()}")
        print(t[max(0, m.start() - 100): m.start() + ctx])
    break
