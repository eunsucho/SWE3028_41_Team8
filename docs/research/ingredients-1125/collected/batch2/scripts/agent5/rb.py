# 여러 도메인의 robots.txt 확인 + 첫 화면 리다이렉트 확인. 사용: py -I rb.py https://host1/path https://host2/ ...
import sys, os, json
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import f5


def one(u):
    ok, why = f5.robots(u)
    info = json.load(open(os.path.join(f5.SCRATCH, "robots", f5.urllib.parse.urlsplit(u).netloc.replace(":", "_") + ".json"), encoding="utf-8"))
    return f"{u}\t{ok}\t{why}\trobots_status={info['status']}"


with ThreadPoolExecutor(8) as ex:
    for r in ex.map(one, sys.argv[1:]):
        print(r)
