# 캐시된 이니스프리 상품 페이지에서 상품정보 제공고시 항목("9xxxx","항목명","값")을 모두 보여 준다 (요청 없음).
# 사용: py -I innis_notice.py ID [ID ...]
import sys, os, re, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tool

PAT = re.compile(r'"(9\d{4})","((?:[^"\\]|\\.){1,80})","((?:[^"\\]|\\.)*)"')
for pid in sys.argv[1:]:
    h = tool.cache_get(f"https://www.innisfree.com/kr/ko/dp/product/{pid}")
    print("=====", pid, "NOCACHE" if h is None else "")
    if not h:
        continue
    for m in PAT.finditer(h):
        v = json.loads('"' + m.group(3) + '"')
        print(m.group(1), json.loads('"' + m.group(2) + '"').strip(), "=>", v.replace("\r\n", " / ")[:3000])
