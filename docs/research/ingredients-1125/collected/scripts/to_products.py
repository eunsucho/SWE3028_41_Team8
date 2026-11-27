"""official_mall_*.csv → products 행(JSON). 전성분 원문을 성분 하나씩으로 나눈다.

- 쉼표로 나누되 숫자 사이 쉼표(1,2-헥산다이올, 4,000ppm)는 나누지 않는다.
- 쉼표가 없고 띄어쓰기로만 나뉜 목록(케라스타즈)은 띄어쓰기로 나눈다(한글 성분명에는 띄어쓰기가 없다).
- 영문 INCI만 있는 행은 넣지 않고 따로 표시한다(표기 규칙이 한글 기준).
사용: py -I to_products.py <csv> <out.json>
"""
import csv
import json
import re
import sys


def split_ingredients(raw: str) -> list[str]:
    raw = raw.strip().rstrip('.')
    # 구분자로 쓰인 쉼표(숫자 사이가 아닌 것)가 3개 이상일 때만 쉼표 목록으로 본다.
    # 띄어쓰기 목록 안의 '2-올레아미도-1,3-옥타데칸디올' 같은 이름 속 쉼표에 속지 않게.
    if len(re.findall(r'(?<!\d),|,(?!\d)', raw)) >= 3:
        # 숫자 사이 쉼표(1,2- / 4,000)만 남기고 나눈다: 앞이 숫자가 아니거나 뒤가 숫자가 아니면 나눔
        parts = re.split(r'(?<!\d),|,(?!\d)', raw)
    else:
        parts = raw.split()
    return [p.strip() for p in parts if p.strip()]


def main(src: str, out: str) -> None:
    rows = list(csv.DictReader(open(src, encoding='utf-8')))
    products, skipped = [], []
    for r in rows:
        raw = r['full_ingredients_raw']
        hangul = len(re.findall(r'[가-힣]', raw))
        if hangul < 20:
            skipped.append({'brand': r['brand'], 'name': r['name'], 'why': 'english_inci_only'})
            continue
        products.append({
            'brand': r['brand'].strip(),
            'name': r['name'].strip(),
            'ingredients': split_ingredients(raw),
            'source_url': r['source_url'],
            'source_type': r['source_type'] or 'official_mall',
            'collected_at': r['collected_at'],
            'product_class': r['product_class'] or 'cosmetic',
            'functional_types': [x.strip() for x in re.split(r'[;,/]', r['functional_types']) if x.strip()],
            'active_ingredients': r['active_ingredients'] or None,
            'danawa_pcode': r['danawa_pcode'] or None,
            'notes': r['notes'],
        })
    json.dump({'products': products, 'skipped': skipped}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
