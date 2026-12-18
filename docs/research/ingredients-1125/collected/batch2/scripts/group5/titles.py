# URL 목록의 <title>만 모으기 (robots 확인, 도메인 간격 지킴). 사용: py -I titles.py URLS.txt OUT.tsv [kwregex]
# kwregex 가 주어지면 제목이 맞을 때만 출력 파일에 적음 (전부는 진행 로그에)
import sys, os, re, html
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import f5

src, out = sys.argv[1], sys.argv[2]
kw = sys.argv[3] if len(sys.argv) > 3 else None
done = set()
if os.path.exists(out):
    done = {l.split("\t")[0] for l in open(out, encoding="utf-8")}
fo = open(out, "a", encoding="utf-8")
for u in [l.strip() for l in open(src, encoding="utf-8") if l.strip()]:
    if u in done:
        continue
    ok, st, fu, h, why = f5.page(u)
    m = re.search(r"(?is)<title>(.*?)</title>", h or "")
    t = re.sub(r"\s+", " ", html.unescape(m.group(1))).strip() if m else ""
    fo.write(f"{u}\t{st}\t{t}\n")
    fo.flush()
