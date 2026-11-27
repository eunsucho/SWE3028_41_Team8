import json, sys, pathlib
sys.path.insert(0, '.')
import build_classification as b  # noqa  (재실행됨)
P = b.P
out = {}
for i, p in enumerate(P):
    tags = set(p['look']) | set(p['caution'])
    for raw in p['ingredients']:
        for k in b.dict_keys(raw, loose=True):
            if k.endswith('?') and k[:-1] not in tags:
                out.setdefault(k[:-1], []).append((i, p['name'], raw))
    al = [raw for raw in p['ingredients'] if 'allergen_fragrance' in b.dict_keys(raw)]
    if al == ['벤질알코올']:
        out.setdefault('benzyl_only', []).append((i, p['name']))
json.dump(out, open('border.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for k, v in out.items():
    print(k, len(v))
    for x in v: print('   ', x)
