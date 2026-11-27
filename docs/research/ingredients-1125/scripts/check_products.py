# 제품 쌍별 전성분 비교(동일 처방 후보) + 성분 원문 이상값 탐색
import json, pathlib, itertools, collections

ROOT = pathlib.Path(__file__).resolve().parents[4]
src = (ROOT / 'app' / 'src' / 'data' / 'products.ts').read_text(encoding='utf-8')
P, _ = json.JSONDecoder().raw_decode(src[src.index('= [') + 2:])

for (i, a), (j, b) in itertools.combinations(enumerate(P), 2):
    if not a['ingredients'] or not b['ingredients']:
        continue
    sa, sb = set(a['ingredients']), set(b['ingredients'])
    jac = len(sa & sb) / len(sa | sb)
    if jac >= 0.85:
        print(f'{jac:.2f} same_order={a["ingredients"]==b["ingredients"]} [{i}] {a["name"]}  <->  [{j}] {b["name"]}  tags_equal={(a["look"],a["caution"])==(b["look"],b["caution"])}')

print()
for i, p in enumerate(P):
    c = collections.Counter(p['ingredients'])
    d = [k for k, v in c.items() if v > 1]
    odd = [x for x in p['ingredients'] if any(ch in x for ch in '*※™()（）:') or len(x) <= 2]
    if d or odd:
        print(i, p['name'], 'dups', d, 'odd', odd)
    if '정제수' not in p['ingredients']:
        print('no water', i, p['name'], p['ingredients'][:5])
