# 캐시한 상세 페이지의 이미지 목록 (사이트 장식 이미지 제외) 끝 N개. 사용: py -I lastimgs.py results.jsonl N id1 id2 ...
import sys, os, re, json, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
import f3

src, n, ids = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
SKIP = re.compile(r"facebook|/_dj/|/_idio/|morenvyimg|/web/product/(big|small|medium|tiny|extra)|kakao|\.svg|/iv/img|naver|ico_|banner|bn_|pg_|OUTRO|INTRO|official|guide|notice|delivery|common", re.I)
for l in open(src, encoding="utf-8"):
    r = json.loads(l)
    if r["id"] not in ids or "cache" not in r:
        continue
    h = open(os.path.join(f3.SCRATCH, "cache", r["cache"] + ".html"), encoding="utf-8").read()
    im = [u for u in f3.detail_imgs(h, r["url"]) if not SKIP.search(u)]
    print("##", r["id"], r.get("title"), "imgs", len(im))
    for u in im[-n:]:
        print("   ", urllib.parse.unquote(u))
