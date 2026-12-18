# 캐시된 이니스프리 페이지의 고시 '모든 성분'(90090) 값을 group2.csv에 한 줄 추가.
# 사용: py -I innis_add.py ID "제품명" 용량 [product_class] [functional_types] [추가 notes]
import sys, os, re, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tool, out

a = sys.argv[1:]
pid, name, vol = a[0], a[1], a[2]
pc = a[3] if len(a) > 3 else "cosmetic"
ft = a[4] if len(a) > 4 else ""
extra = a[5] if len(a) > 5 else ""
u = f"https://www.innisfree.com/kr/ko/dp/product/{pid}"
h = tool.cache_get(u)
items = {}
for m in re.finditer(r'"(9\d{4})","((?:[^"\\]|\\.){1,80})","((?:[^"\\]|\\.)*)"', h):
    items[m.group(1)] = json.loads('"' + m.group(3) + '"')
ing = items["90090"].strip()
fn = items.get("90070", "").strip()
out.add(dict(brand="이니스프리", name=name, volume=vol, full_ingredients_raw=ing, source_url=u, product_class=pc,
             functional_types=ft, notes=("상품정보 제공고시 '모든 성분' 칸(페이지 내 JSON 텍스트). 기능성 칸: " + fn + ("; " + extra if extra else ""))))
