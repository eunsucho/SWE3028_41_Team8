# URL 목록 파일(한 줄에 URL 하나)을 받아 도메인별로 순서대로(도메인 사이는 병렬) 가져와 캐시하고,
# 전성분 후보 위치를 요약한다. 요청은 tool.fetch_ok (robots 확인 + 3.5초 간격)만 쓴다.
# 사용: py -I batch.py urls.txt out.jsonl
import sys, os, re, json, collections, concurrent.futures as cf, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tool
from common import fetch


def summarize(u, st, h):
    rec = {"url": u, "http": st}
    if not h:
        rec["status"] = "blocked_or_fail"; return rec
    t = fetch.text_of(h)
    title = re.search(r"(?is)<title>(.*?)</title>", h)
    rec["title"] = title.group(1).strip()[:150] if title else None
    hits = []
    for m in tool.LABEL.finditer(t):
        hits.append(t[m.start(): m.start() + 300].replace("\n", " / "))
    rec["label_hits"] = hits[:4]
    rec["jeongjesu"] = [t[max(0, m.start() - 120): m.start() + 200].replace("\n", " / ") for m in re.finditer("정제수", t)][:3]
    imgs = re.findall(r'<img[^>]+?(?:ec-data-src|data-src|src)=["\']([^"\']+)["\']', h)
    rec["imgs"] = [i for i in imgs if re.search(r"(?i)web/upload|editor|detail", i) and not re.search(r"(?i)icon|btn|logo|category", i)]
    return rec


def run_host(urls):
    out = []
    for u in urls:
        st, fu, h = tool.fetch_ok(u)
        out.append(summarize(u, st, h))
    return out


if __name__ == "__main__":
    urls = [l.strip() for l in open(sys.argv[1], encoding="utf-8") if l.strip() and not l.startswith("#")]
    g = collections.OrderedDict()
    for u in urls:
        g.setdefault(urllib.parse.urlsplit(u).netloc, []).append(u)
    res = []
    with cf.ThreadPoolExecutor(8) as ex:
        for r in ex.map(run_host, g.values()):
            res.extend(r)
    with open(sys.argv[2], "w", encoding="utf-8") as f:
        for r in res:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    for r in res:
        print(r.get("http"), len(r.get("jeongjesu", [])), len(r.get("label_hits", [])), len(r.get("imgs", [])), r.get("title"))
