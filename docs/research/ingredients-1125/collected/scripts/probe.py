# 후보 도메인마다 robots.txt + 첫 화면 제목만 확인 (도메인별 1~2회 요청)
# 사용: py probe.py dom1 dom2 ...
import sys, os, re, json, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(__file__))
import fetch


def one(dom):
    url = dom if dom.startswith("http") else f"https://{dom}/"
    ok, why = fetch.robots(url)
    if not ok:
        return dom, ok, why, None, None, None
    st, fu, body, cs = fetch.get(url)
    h = fetch.decode(body, cs)
    t = re.search(r"(?is)<title>(.*?)</title>", h)
    cafe = "cafe24" in h.lower()
    gen = "cafe24" if cafe else ("godo" if "godo" in h.lower() else ("imweb" if "imweb" in h.lower() else ("shopify" if "shopify" in h.lower() else "")))
    return dom, ok, why, st, fu, ((t.group(1).strip()[:80] if t else "") + " | " + gen)


doms = sys.argv[1:]
with cf.ThreadPoolExecutor(8) as ex:
    for r in ex.map(one, doms):
        print(json.dumps(r, ensure_ascii=False))
