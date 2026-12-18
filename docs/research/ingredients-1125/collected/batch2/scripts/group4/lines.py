# 캐시 텍스트에서 정규식에 맞는 '줄'과 다음 줄 몇 개를 보여 준다.
# 사용: py -I -X utf8 lines.py results.jsonl 줄정규식 [--title 패턴] [--after 1] [--w 400]
import sys, os, re, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import a4

src, pat = sys.argv[1], sys.argv[2]
a = sys.argv[3:]
tp = a[a.index("--title") + 1] if "--title" in a else None
up = a[a.index("--url") + 1] if "--url" in a else None
after = int(a[a.index("--after") + 1]) if "--after" in a else 1
w = int(a[a.index("--w") + 1]) if "--w" in a else 400
for l in open(src, encoding="utf-8"):
    r = json.loads(l)
    if r.get("status") != 200 or (tp and not re.search(tp, r.get("title") or "")) or (up and not re.search(up, r["url"])):
        continue
    t = a4.text_of(open(os.path.join(a4.SCRATCH, "cache", r["cache"] + ".html"), encoding="utf-8").read())
    L = t.split("\n")
    print("##", (r.get("title") or "")[:50], r["url"][-50:], r["cache"])
    for i, x in enumerate(L):
        if re.search(pat, x):
            for j in range(i, min(len(L), i + after + 1)):
                print(f"   [{j}] {L[j][:w]}")
