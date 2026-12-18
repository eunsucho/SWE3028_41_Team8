# 이니스프리 product-sitemap의 상품 페이지를 차례로 열어(robots 허용 경로, 3.5초 간격) 제목만 먼저 읽고,
# 헤어·두피 제품이면 끝까지 읽어 innis.py 방식으로 정보를 뽑는다. 결과는 한 줄씩 JSONL로 바로 덧붙인다.
# 사용: py -I innis_scan.py OUT.jsonl   (백그라운드 실행용; 이미 본 id는 건너뜀)
import sys, os, re, json, html, urllib.request, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tool
from common import fetch
import innis

out = sys.argv[1]
seen = set()
if os.path.exists(out):
    for l in open(out, encoding="utf-8"):
        try:
            seen.add(json.loads(l)["id"])
        except Exception:
            pass
sm = tool.cache_get("https://www.innisfree.com/sitemap/product-sitemap.xml")
ids = re.findall(r"/dp/product/(\d+)", sm)
HAIR = re.compile(r"샴푸|두피|스칼프|스케일|헤어|토닉|탈모")
for pid in ids:
    if pid in seen:
        continue
    u = f"https://www.innisfree.com/kr/ko/dp/product/{pid}"
    ok, why = fetch.robots(u)
    if not ok:
        rec = {"id": pid, "blocked": why}
    else:
        fetch.wait("www.innisfree.com")
        title = ""
        try:
            req = urllib.request.Request(u, headers={"User-Agent": fetch.UA, "Accept-Language": "ko-KR,ko;q=0.9"})
            r = urllib.request.urlopen(req, timeout=25, context=fetch.CTX)
            head = r.read(20000).decode("utf-8", "replace")
            t = re.search(r"(?is)<title>(.*?)</title>", head)
            title = html.unescape(t.group(1)).replace(" | 이니스프리", "").strip() if t else ""
            if HAIR.search(title):
                body = head + r.read().decode("utf-8", "replace")
                tool.cache_put(u, body)
            r.close()
        except Exception as e:
            title = "ERR " + str(e)[:80]
        rec = {"id": pid, "title": title}
        if HAIR.search(title) and not title.startswith("ERR"):
            rec = innis.info(pid) or rec  # 캐시에서 읽음 (추가 요청 없음)
    with open(out, "a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
print("DONE")
