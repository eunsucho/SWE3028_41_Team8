"""products_YYYYMMDD.json → 제품 추가 마이그레이션 SQL. 사전 성분은 DB의 tag_product()로 붙인다.

사용: py -I to_sql.py <products.json> <첫 id> <out.sql>
id는 앱 예비본(app/src/data/products.ts) 순서와 맞춘다(예비본 n번째 = id n).
"""
import json
import sys


def q(v):
    return 'null' if v is None or v == '' else "'" + str(v).replace("'", "''") + "'"


def arr(a):
    return "'{}'::text[]" if not a else 'array[' + ', '.join(q(x) for x in a) + ']::text[]'


def main(src: str, first_id: int, out: str) -> None:
    d = json.load(open(src, encoding='utf-8'))
    lines = []
    for n, p in enumerate(d['products']):
        pid = first_id + n
        name = p['name'] if p['name'].startswith(p['brand']) else f"{p['brand']} {p['name']}"
        lines.append(
            'insert into public.products (id, brand, name, full_ingredients, source, source_url, source_type, collected_at, '
            'product_class, functional_types, active_ingredients, danawa_pcode) values ('
            + ', '.join([str(pid), q(p['brand']), q(name), arr(p['ingredients']), q('브랜드 공식몰 ' + p['collected_at']),
                         q(p['source_url']), q(p['source_type']), q(p['collected_at']), q(p['product_class']),
                         arr(p['functional_types']), q(p['active_ingredients']), q(p['danawa_pcode'])])
            + ') on conflict do nothing;')
    last = first_id + len(d['products']) - 1
    lines.append("select setval(pg_get_serial_sequence('public.products', 'id'), greatest((select max(id) from public.products), 1));")
    lines.append(f'select public.tag_product(id) from public.products where id between {first_id} and {last};')
    open(out, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')


if __name__ == '__main__':
    main(sys.argv[1], int(sys.argv[2]), sys.argv[3])
