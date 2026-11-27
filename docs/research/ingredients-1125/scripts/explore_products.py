# 제품 단위 탐색: 빈 전성분, 브랜드·이름 중복, 태그 개수
import json, collections, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[4]
src = (ROOT / 'app' / 'src' / 'data' / 'products.ts').read_text(encoding='utf-8')
P, _ = json.JSONDecoder().raw_decode(src[src.index('= [') + 2:])
print('products', len(P))
for i, p in enumerate(P):
    print(i, repr(p['brand']), '|', p['name'], '| n_ing', len(p['ingredients']), '| look', p['look'], '| caution', p['caution'])
print()
print('brands', collections.Counter(p['brand'] for p in P))
names = collections.Counter(p['name'] for p in P)
print('dup names', [n for n, c in names.items() if c > 1])
