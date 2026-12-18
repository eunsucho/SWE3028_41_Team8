# 캐시한 페이지 텍스트에서 정규식 주변 보기. 사용: py -I -X utf8 ctx.py results.jsonl 정규식 [--kind text] [--n 120] [--title 패턴]
import sys, os, re, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import a4

src, pat = sys.argv[1], sys.argv[2]
a = sys.argv[3:]
kind = a[a.index("--kind") + 1] if "--kind" in a else None
n = int(a[a.index("--n") + 1]) if "--n" in a else 120
tp = a[a.index("--title") + 1] if "--title" in a else None
for l in open(src, encoding="utf-8"):
    r = json.loads(l)
    if r.get("status") != 200 or (kind and r.get("kind") != kind) or (tp and not re.search(tp, r.get("title") or "")):
        continue
    t = a4.text_of(open(os.path.join(a4.SCRATCH, "cache", r["cache"] + ".html"), encoding="utf-8").read())
    print("##", r.get("title"), r["cache"])
    seen = set()
    for m in re.finditer(pat, t):
        s = t[max(0, m.start() - 30): m.end() + n].replace("\n", " ⏎ ")
        if s not in seen:
            seen.add(s)
            print("   ", s)
