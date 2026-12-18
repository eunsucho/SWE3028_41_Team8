# 후보 도메인 확인: robots.txt → (허용이면) 첫 화면 제목·cafe24 여부. 사용: py -I probe3.py dom1 dom2 ...
import sys, os, re, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(__file__))
import f3


def one(d):
    u = d if d.startswith("http") else "https://" + d + "/"
    ok, why = f3.robots(u)
    if not ok:
        return f"{d}\tBLOCK\t{why}"
    st, fu, h, src = f3.fetch_html(u)
    if st != 200:
        return f"{d}\tHTTP {st}\t{why}\t{(h or '')[:80]!r}"
    t = re.search(r"(?is)<title>(.*?)</title>", h)
    c24 = "cafe24" if re.search(r"cafe24|/product/list\.html|ec-base", h) else ""
    return f"{d}\tOK\t{fu}\t{len(h)}\t{c24}\t{(t.group(1).strip() if t else '')[:60]}\t{why}"


with cf.ThreadPoolExecutor(12) as ex:
    for r in ex.map(one, sys.argv[1:]):
        print(r, flush=True)
